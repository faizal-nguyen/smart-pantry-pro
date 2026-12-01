-- V11-05 E6 (D8 and D9, decided 2026-11-30): the list's line price, and the account's aisle order.
--
-- * shopping_list.estimated_line_price is the price of the whole line, unknown when null. The
--   historical estimated_price stays as it was: it is never converted nor added up. Only
--   shopping_update writes the line price (D15: the client reads the list, never writes it).
-- * A price does not survive a change of quantity it was not given with: a merge (shopping_aggregate:
--   a manual add, recipe_add_missing, menu_add_missing), a reduction by the menu (shopping_reduce), a
--   receipt (reconcile_receipt), or a shopping_update that changes the quantity or the unit without
--   the line price clears it and sets line_price_review. Writing the line price, even to null,
--   clears the mark; it is kept to the cent.
-- * line_price_review accepts null, read as false: undo of a transfer (execute_stock_command) puts a
--   row back from a snapshot, and a snapshot taken before this migration has no such key, which
--   jsonb_populate_record turns into null. undo_shopping_command puts false instead.
-- * undo_shopping_command restores both columns; its list of columns is fixed.
-- * mobile_routine_preferences.aisle_order is the account's order of the aisles of
--   packages/shared/src/shopping-aisles.ts: 1 to 30 distinct keys of 1 to 60 characters, not blank,
--   null for the default order. The account writes it directly under RLS, like its other preferences.
-- * stock_routine_capabilities() becomes 8: the API sends a line price to a database that has it.
-- Every replaced function is the body of its last definition (20261123120000, 20261124090000 or
-- 20261127090000) with only these additions. Export (any public table with user_id, 20261127160000)
-- and account deletion cover the new columns (whole rows). merge_product_into, an administration
-- path, still adds quantities without clearing a line price (docs/implementations/V11-05-E6.md).
-- Idempotent.
BEGIN;

ALTER TABLE public.shopping_list ADD COLUMN IF NOT EXISTS estimated_line_price numeric;
ALTER TABLE public.shopping_list ADD COLUMN IF NOT EXISTS line_price_review boolean DEFAULT false;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.shopping_list'::regclass AND conname = 'shopping_list_line_price') THEN
    ALTER TABLE public.shopping_list ADD CONSTRAINT shopping_list_line_price
      CHECK (estimated_line_price IS NULL OR (estimated_line_price >= 0 AND estimated_line_price <= 100000));
  END IF;
END $$;
COMMENT ON COLUMN public.shopping_list.estimated_line_price IS 'V11-05 D9: price of the whole line, unknown when null; never derived from estimated_price.';
COMMENT ON COLUMN public.shopping_list.line_price_review IS 'V11-05 D9: the line price was cleared by a quantity change; null reads as false.';

-- The order of the aisles: 1 to 30 distinct keys of 1 to 60 characters, not blank, or none for the default order.
CREATE OR REPLACE FUNCTION private.aisle_order_valid(p_order text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT p_order IS NULL OR (cardinality(p_order) BETWEEN 1 AND 30
    AND NOT EXISTS (SELECT 1 FROM unnest(p_order) AS k(aisle)
      WHERE k.aisle IS NULL OR char_length(k.aisle) NOT BETWEEN 1 AND 60 OR btrim(k.aisle) = '')
    AND (SELECT count(DISTINCT k.aisle) FROM unnest(p_order) AS k(aisle)) = cardinality(p_order))
$$;
ALTER TABLE public.mobile_routine_preferences ADD COLUMN IF NOT EXISTS aisle_order text[];
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.mobile_routine_preferences'::regclass AND conname = 'mobile_routine_preferences_aisle_order') THEN
    ALTER TABLE public.mobile_routine_preferences ADD CONSTRAINT mobile_routine_preferences_aisle_order CHECK (private.aisle_order_valid(aisle_order));
  END IF;
END $$;

-- Body of 20261123120000; a merge clears the line price it no longer matches, and marks it.
CREATE OR REPLACE FUNCTION private.shopping_aggregate(p_user uuid,p_command uuid,p_product uuid,p_quantity numeric,p_unit text,p_mode text,
  p_section text DEFAULT NULL,p_target uuid DEFAULT NULL,p_target_version bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
  v_unit text:=nullif(btrim(p_unit),''); v_section text:=nullif(btrim(p_section),'');
  v_row public.shopping_list%ROWTYPE; v_after public.shopping_list%ROWTYPE;
  v_add numeric; v_converted numeric; v_listed numeric; v_note text;
BEGIN
  IF v_unit IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
  IF length(v_unit)>40 OR length(v_section)>60 OR p_mode NOT IN ('increment','complete_to') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  IF p_quantity IS NULL OR p_quantity<=0 OR p_quantity>1000000000 OR p_quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
  -- Every row of the product is locked in a stable order before any choice.
  PERFORM 1 FROM public.shopping_list WHERE user_id=p_user AND product_id=p_product ORDER BY id FOR UPDATE;
  IF p_target IS NOT NULL THEN
    SELECT s.* INTO v_row FROM public.shopping_list s WHERE s.id=p_target AND s.user_id=p_user;
    IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
    IF v_row.stock_version IS DISTINCT FROM p_target_version OR v_row.product_id<>p_product OR v_row.is_purchased
      OR private.stock_quantity_in_unit_or_null(1,v_unit,coalesce(v_row.unit,(SELECT unit_type FROM public.products WHERE id=v_row.product_id))) IS NULL THEN
      RAISE EXCEPTION 'CONFLICT';
    END IF;
  ELSE
    SELECT s.* INTO v_row FROM public.shopping_list s JOIN public.products p ON p.id=s.product_id
    WHERE s.user_id=p_user AND s.product_id=p_product AND NOT s.is_purchased
      AND private.stock_quantity_in_unit_or_null(1,v_unit,coalesce(s.unit,p.unit_type)) IS NOT NULL
    ORDER BY s.created_at,s.id LIMIT 1;
  END IF;
  IF p_mode='complete_to' THEN
    SELECT coalesce(sum(private.stock_quantity_in_unit_or_null(s.quantity,coalesce(s.unit,p.unit_type),v_unit)),0) INTO v_listed
    FROM public.shopping_list s JOIN public.products p ON p.id=s.product_id
    WHERE s.user_id=p_user AND s.product_id=p_product AND NOT s.is_purchased;
    v_add:=trim_scale(round(p_quantity-v_listed,9));
    IF v_add<=0.000000001 THEN RETURN NULL; END IF;
  ELSE
    v_add:=trim_scale(p_quantity);
  END IF;
  IF v_row.id IS NOT NULL THEN
    v_converted:=trim_scale(private.stock_quantity_in_unit_or_null(v_add,v_unit,coalesce(v_row.unit,(SELECT unit_type FROM public.products WHERE id=v_row.product_id))));
    UPDATE public.shopping_list s SET quantity=trim_scale(s.quantity+v_converted),unit=coalesce(s.unit,p.unit_type),
      store_section=coalesce(nullif(btrim(s.store_section),''),v_section),
      estimated_line_price=NULL,
      line_price_review=coalesce(s.line_price_review,false) OR s.estimated_line_price IS NOT NULL
    FROM public.products p WHERE s.id=v_row.id AND p.id=s.product_id RETURNING s.* INTO v_after;
    INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
    VALUES(p_user,p_command,v_row.id,'updated',to_jsonb(v_row),v_after.stock_version);
    RETURN private.shopping_change(v_after,'merged',v_converted);
  END IF;
  -- A new row: say why when the product is already listed.
  IF EXISTS (SELECT 1 FROM public.shopping_list WHERE user_id=p_user AND product_id=p_product AND NOT is_purchased) THEN v_note:='unit_incompatible';
  ELSIF EXISTS (SELECT 1 FROM public.shopping_list WHERE user_id=p_user AND product_id=p_product) THEN v_note:='purchased_pending'; END IF;
  INSERT INTO public.shopping_list(user_id,product_id,quantity,unit,is_purchased,store_section)
  VALUES(p_user,p_product,v_add,v_unit,false,v_section) RETURNING * INTO v_after;
  INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
  VALUES(p_user,p_command,v_after.id,'created',NULL,v_after.stock_version);
  RETURN private.shopping_change(v_after,'created',v_add,v_note);
END $$;

-- Body of 20261123120000; shopping_update also writes the line price (to the cent), which clears its mark;
-- a quantity or a unit changed without it clears the line price it no longer matches, and marks it.
CREATE OR REPLACE FUNCTION private.shopping_command(p_user uuid,p_command uuid,p_type text,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
  v_items jsonb:=p_payload->'items'; v_item jsonb; v_changes jsonb:='[]';
  v_row public.shopping_list%ROWTYPE; v_after public.shopping_list%ROWTYPE;
  v_product uuid; v_quantity numeric; v_price numeric; v_line numeric; v_unit text; v_stale boolean;
BEGIN
  IF jsonb_typeof(v_items) IS DISTINCT FROM 'array' OR jsonb_array_length(v_items) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_items) i WHERE jsonb_typeof(i)<>'object' OR i ? 'user_id') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;

  IF p_type='shopping_add' THEN
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) WITH ORDINALITY ORDER BY ordinality LOOP
      IF coalesce(v_item->>'origin','') NOT IN ('manual','stock_row','restock','frequent','assistant')
        OR (v_item ? 'product_id')=(v_item ? 'name')
        OR (v_item ? 'target' AND (jsonb_typeof(v_item->'target')<>'object' OR NOT (v_item->'target') ? 'id' OR NOT (v_item->'target') ? 'expected_version')) THEN
        RAISE EXCEPTION 'INVALID_COMMAND';
      END IF;
      v_quantity:=(v_item->>'quantity')::numeric;
      IF v_quantity IS NULL OR v_quantity<=0 OR v_quantity>1000000000 OR v_quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      IF nullif(btrim(v_item->>'unit'),'') IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
      IF v_item ? 'product_id' THEN
        v_product:=(v_item->>'product_id')::uuid;
        IF NOT EXISTS (SELECT 1 FROM public.products WHERE id=v_product) THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
      ELSE
        v_product:=private.shopping_resolve_product(v_item->>'name',v_item->>'category',v_item->>'unit');
      END IF;
      v_changes:=v_changes||jsonb_build_array(private.shopping_aggregate(p_user,p_command,v_product,v_quantity,v_item->>'unit','increment',
        v_item->>'store_section',(v_item#>>'{target,id}')::uuid,(v_item#>>'{target,expected_version}')::bigint));
    END LOOP;
    RETURN v_changes;
  END IF;

  -- Compared as uuids: the same row written in another case is still a duplicate.
  IF (SELECT count(DISTINCT (value->>'id')::uuid) FROM jsonb_array_elements(v_items))<>jsonb_array_length(v_items) THEN RAISE EXCEPTION 'DUPLICATE_ITEM'; END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) ORDER BY value->>'id' LOOP
    IF NOT v_item ? 'expected_version' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    SELECT * INTO v_row FROM public.shopping_list WHERE id=(v_item->>'id')::uuid AND user_id=p_user FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
    IF (v_item->>'expected_version')::bigint IS DISTINCT FROM v_row.stock_version THEN RAISE EXCEPTION 'CONFLICT'; END IF;

    IF p_type='shopping_check' THEN
      IF jsonb_typeof(v_item->'purchased') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      IF v_row.is_purchased=(v_item->>'purchased')::boolean THEN
        v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_row,'unchanged'));
        CONTINUE;
      END IF;
      UPDATE public.shopping_list SET is_purchased=(v_item->>'purchased')::boolean WHERE id=v_row.id RETURNING * INTO v_after;
      INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
      VALUES(p_user,p_command,v_row.id,'updated',to_jsonb(v_row),v_after.stock_version);
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,CASE WHEN v_after.is_purchased THEN 'checked' ELSE 'unchecked' END));

    ELSIF p_type='shopping_update' THEN
      IF NOT v_item ?| ARRAY['name','quantity','unit','estimated_price','estimated_line_price','store_section'] THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      v_quantity:=CASE WHEN v_item ? 'quantity' THEN (v_item->>'quantity')::numeric END;
      IF v_item ? 'quantity' AND (v_quantity IS NULL OR v_quantity<=0 OR v_quantity>1000000000 OR v_quantity::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      v_unit:=CASE WHEN v_item ? 'unit' THEN nullif(btrim(v_item->>'unit'),'') ELSE v_row.unit END;
      IF v_item ? 'unit' AND v_unit IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
      IF length(v_unit)>40 OR length(btrim(v_item->>'store_section'))>60 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      IF v_item ? 'estimated_price' AND jsonb_typeof(v_item->'estimated_price') NOT IN ('null','number') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      v_price:=(v_item->>'estimated_price')::numeric;
      IF v_price IS NOT NULL AND (v_price<0 OR v_price>100000 OR v_price::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      IF v_item ? 'estimated_line_price' AND jsonb_typeof(v_item->'estimated_line_price') NOT IN ('null','number') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      v_line:=round((v_item->>'estimated_line_price')::numeric,2);
      IF v_line IS NOT NULL AND (v_line<0 OR v_line>100000 OR v_line::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      v_stale:=NOT v_item ? 'estimated_line_price' AND v_row.estimated_line_price IS NOT NULL
        AND ((v_item ? 'quantity' AND v_quantity IS DISTINCT FROM v_row.quantity) OR v_unit IS DISTINCT FROM v_row.unit);
      v_product:=CASE WHEN v_item ? 'name' THEN private.shopping_resolve_product(v_item->>'name',v_item->>'category',v_unit) ELSE v_row.product_id END;
      UPDATE public.shopping_list SET product_id=v_product,
        quantity=CASE WHEN v_item ? 'quantity' THEN v_quantity ELSE quantity END,
        unit=v_unit,
        estimated_price=CASE WHEN v_item ? 'estimated_price' THEN v_price ELSE estimated_price END,
        estimated_line_price=CASE WHEN v_item ? 'estimated_line_price' THEN v_line WHEN v_stale THEN NULL ELSE estimated_line_price END,
        line_price_review=CASE WHEN v_item ? 'estimated_line_price' THEN false WHEN v_stale THEN true ELSE line_price_review END,
        store_section=CASE WHEN v_item ? 'store_section' THEN nullif(btrim(v_item->>'store_section'),'') ELSE store_section END
      WHERE id=v_row.id RETURNING * INTO v_after;
      INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
      VALUES(p_user,p_command,v_row.id,'updated',to_jsonb(v_row),v_after.stock_version);
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,'updated'));

    ELSIF p_type='shopping_remove' THEN
      DELETE FROM public.shopping_list WHERE id=v_row.id;
      INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
      VALUES(p_user,p_command,v_row.id,'deleted',to_jsonb(v_row),NULL);
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_row,'removed'));

    ELSE
      RAISE EXCEPTION 'INVALID_COMMAND';
    END IF;
  END LOOP;
  RETURN v_changes;
END $$;

-- Body of 20261124090000; a reduction clears the line price it no longer matches, and marks it.
CREATE OR REPLACE FUNCTION private.shopping_reduce(p_user uuid,p_command uuid,p_row public.shopping_list,p_quantity numeric) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v_after public.shopping_list%ROWTYPE; v_next numeric:=trim_scale(round(p_row.quantity-p_quantity,9));
BEGIN
  IF v_next<=0.000000001 THEN
    DELETE FROM public.shopping_list WHERE id=p_row.id;
    INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
    VALUES(p_user,p_command,p_row.id,'deleted',to_jsonb(p_row),NULL);
    RETURN private.shopping_change(p_row,'removed',p_quantity);
  END IF;
  UPDATE public.shopping_list SET quantity=v_next,estimated_line_price=NULL,
    line_price_review=coalesce(line_price_review,false) OR estimated_line_price IS NOT NULL
  WHERE id=p_row.id RETURNING * INTO v_after;
  INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
  VALUES(p_user,p_command,p_row.id,'updated',to_jsonb(p_row),v_after.stock_version);
  RETURN private.shopping_change(v_after,'reduced',p_quantity);
END $$;

-- Body of 20261123120000; undo restores the line price and its mark too.
CREATE OR REPLACE FUNCTION private.undo_shopping_command(p_user uuid,p_original uuid,p_command uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
  v_sid uuid; v_first public.shopping_movements%ROWTYPE; v_last public.shopping_movements%ROWTYPE;
  v_row public.shopping_list%ROWTYPE; v_before public.shopping_list%ROWTYPE; v_after public.shopping_list%ROWTYPE;
  v_changes jsonb:='[]';
BEGIN
  PERFORM 1 FROM public.shopping_list WHERE user_id=p_user AND id IN
    (SELECT shopping_id FROM public.shopping_movements WHERE user_id=p_user AND command_id=p_original) ORDER BY id FOR UPDATE;
  FOR v_sid IN SELECT DISTINCT shopping_id FROM public.shopping_movements WHERE user_id=p_user AND command_id=p_original ORDER BY shopping_id LOOP
    SELECT * INTO v_first FROM public.shopping_movements WHERE user_id=p_user AND command_id=p_original AND shopping_id=v_sid ORDER BY id LIMIT 1;
    SELECT * INTO v_last FROM public.shopping_movements WHERE user_id=p_user AND command_id=p_original AND shopping_id=v_sid ORDER BY id DESC LIMIT 1;
    SELECT * INTO v_row FROM public.shopping_list WHERE id=v_sid;
    IF v_last.kind='deleted' THEN
      -- The row comes back under its identity, unless that identity was taken since.
      IF FOUND OR v_first.kind='created' THEN RAISE EXCEPTION 'UNDO_CONFLICT'; END IF;
      -- A snapshot older than the line price has no mark: it comes back false.
      INSERT INTO public.shopping_list SELECT (jsonb_populate_record(NULL::public.shopping_list,v_first.before ||
        jsonb_build_object('stock_version',(v_first.before->>'stock_version')::bigint+1,'updated_at',now(),
          'line_price_review',coalesce((v_first.before->>'line_price_review')::boolean,false)))).* RETURNING * INTO v_after;
      INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
      VALUES(p_user,p_command,v_sid,'created',NULL,v_after.stock_version);
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,'restored'));
    ELSE
      IF NOT FOUND OR v_row.user_id<>p_user OR v_row.stock_version IS DISTINCT FROM v_last.version_after THEN RAISE EXCEPTION 'UNDO_CONFLICT'; END IF;
      IF v_first.kind='created' THEN
        DELETE FROM public.shopping_list WHERE id=v_sid;
        INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
        VALUES(p_user,p_command,v_sid,'deleted',to_jsonb(v_row),NULL);
        v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_row,'removed'));
      ELSE
        v_before:=jsonb_populate_record(NULL::public.shopping_list,v_first.before);
        UPDATE public.shopping_list SET product_id=v_before.product_id,quantity=v_before.quantity,unit=v_before.unit,
          is_purchased=v_before.is_purchased,priority=v_before.priority,estimated_price=v_before.estimated_price,store_section=v_before.store_section,
          estimated_line_price=v_before.estimated_line_price,line_price_review=coalesce(v_before.line_price_review,false)
        WHERE id=v_sid RETURNING * INTO v_after;
        INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
        VALUES(p_user,p_command,v_sid,'updated',to_jsonb(v_row),v_after.stock_version);
        v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,'restored'));
      END IF;
    END IF;
  END LOOP;
  RETURN v_changes;
END $$;

-- Body of 20261127090000; a receipt that changes the quantity of a priced line clears its price, and marks it.
CREATE OR REPLACE FUNCTION private.reconcile_receipt(p_user uuid,p_command uuid,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
  v_scan public.receipt_scans%ROWTYPE; v_lines jsonb:=p_payload->'lines'; v_line jsonb;
  v_row public.shopping_list%ROWTYPE; v_after public.shopping_list%ROWTYPE; v_rest public.shopping_list%ROWTYPE;
  v_changes jsonb:='[]'; v_sid uuid; v_unit text; v_bought numeric; v_left numeric; v_incompatible boolean;
  v_quantity numeric; v_product uuid; v_unit_price numeric; v_total_price numeric; v_count integer;
BEGIN
  IF jsonb_typeof(v_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(v_lines) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  -- Each line: its index in the scan, a name, a quantity, a unit, prices known or null, a target or null.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) l WHERE jsonb_typeof(l)<>'object' OR l ? 'user_id'
    OR jsonb_typeof(l->'line_index') IS DISTINCT FROM 'number' OR jsonb_typeof(l->'quantity') IS DISTINCT FROM 'number'
    OR jsonb_typeof(l->'name') IS DISTINCT FROM 'string' OR length(btrim(l->>'name')) NOT BETWEEN 1 AND 120
    OR jsonb_typeof(l->'unit') IS DISTINCT FROM 'string' OR length(btrim(l->>'unit')) NOT BETWEEN 1 AND 40
    OR NOT l ? 'target' OR jsonb_typeof(l->'target') NOT IN ('null','object')
    OR (jsonb_typeof(l->'target')='object' AND (jsonb_typeof(l#>'{target,shopping_id}') IS DISTINCT FROM 'string'
      OR jsonb_typeof(l#>'{target,expected_version}') IS DISTINCT FROM 'number'))) THEN
    RAISE EXCEPTION 'INVALID_COMMAND';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) l WHERE (l->>'quantity')::numeric<=0 OR (l->>'quantity')::numeric>1000000000) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
  -- The scan: the account's, read, and applied once even under another command identity.
  SELECT * INTO v_scan FROM public.receipt_scans WHERE id=(p_payload->>'receipt_scan_id')::uuid AND user_id=p_user FOR UPDATE;
  IF NOT FOUND OR v_scan.state='failed' THEN RAISE EXCEPTION 'RECEIPT_NOT_FOUND'; END IF;
  IF v_scan.state='applied' THEN RAISE EXCEPTION 'RECEIPT_ALREADY_APPLIED'; END IF;
  v_count:=jsonb_array_length(v_scan.lines);
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) l WHERE (l->>'line_index')::numeric<>trunc((l->>'line_index')::numeric)
    OR (l->>'line_index')::numeric<0 OR (l->>'line_index')::numeric>=v_count) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  IF (SELECT count(DISTINCT (l->>'line_index')::numeric) FROM jsonb_array_elements(v_lines) l)<>jsonb_array_length(v_lines) THEN RAISE EXCEPTION 'DUPLICATE_ITEM'; END IF;

  -- The rows of the list the lines name, in a stable order: the account's, at their version. Several
  -- lines may name one row: their quantities add up in the row's unit. Less than the row leaves the
  -- remainder to buy on an unchecked row (D14).
  FOR v_sid IN SELECT DISTINCT (l#>>'{target,shopping_id}')::uuid FROM jsonb_array_elements(v_lines) l
    WHERE jsonb_typeof(l->'target')='object' ORDER BY 1 LOOP
    SELECT * INTO v_row FROM public.shopping_list WHERE id=v_sid AND user_id=p_user FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_lines) l WHERE jsonb_typeof(l->'target')='object'
      AND (l#>>'{target,shopping_id}')::uuid=v_sid AND (l#>>'{target,expected_version}')::numeric IS DISTINCT FROM v_row.stock_version) THEN
      RAISE EXCEPTION 'CONFLICT';
    END IF;
    v_unit:=coalesce(v_row.unit,(SELECT unit_type FROM public.products WHERE id=v_row.product_id));
    SELECT sum(private.stock_quantity_in_unit_or_null((l->>'quantity')::numeric,btrim(l->>'unit'),v_unit)),
      bool_or(private.stock_quantity_in_unit_or_null((l->>'quantity')::numeric,btrim(l->>'unit'),v_unit) IS NULL)
    INTO v_bought,v_incompatible
    FROM jsonb_array_elements(v_lines) l WHERE jsonb_typeof(l->'target')='object' AND (l#>>'{target,shopping_id}')::uuid=v_sid;
    IF v_incompatible OR v_unit IS NULL THEN RAISE EXCEPTION 'UNIT_INCOMPATIBLE'; END IF;
    v_bought:=trim_scale(round(v_bought,9));
    IF v_bought<=0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
    -- A row already checked by hand was declared bought: it takes the receipt's quantity, no remainder.
    -- Below a millionth of the row (a rounding of the units), nothing is left to buy.
    v_left:=CASE WHEN v_row.is_purchased THEN 0 ELSE trim_scale(round(v_row.quantity-v_bought,9)) END;
    -- V11-05 E6: the quantity bought (in the row's unit) replaces the row's; a line price that no longer matches it is cleared, and marked.
    UPDATE public.shopping_list SET quantity=v_bought,unit=v_unit,is_purchased=true,
      estimated_line_price=CASE WHEN estimated_line_price IS NOT NULL AND quantity IS DISTINCT FROM v_bought THEN NULL ELSE estimated_line_price END,
      line_price_review=CASE WHEN estimated_line_price IS NOT NULL AND quantity IS DISTINCT FROM v_bought THEN true ELSE line_price_review END
    WHERE id=v_row.id RETURNING * INTO v_after;
    INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
    VALUES(p_user,p_command,v_row.id,'updated',to_jsonb(v_row),v_after.stock_version);
    IF v_left>greatest(0.000000001,v_row.quantity*0.000001) THEN
      INSERT INTO public.shopping_list(user_id,product_id,quantity,unit,is_purchased,priority,store_section)
      VALUES(p_user,v_row.product_id,v_left,v_unit,false,v_row.priority,v_row.store_section) RETURNING * INTO v_rest;
      INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
      VALUES(p_user,p_command,v_rest.id,'created',NULL,v_rest.stock_version);
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,'checked',NULL,'receipt_partial'),
        private.shopping_change(v_rest,'created',v_left,'receipt_remainder'));
    ELSE
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,CASE WHEN v_row.is_purchased THEN 'updated' ELSE 'checked' END));
    END IF;
  END LOOP;

  -- Each line: a purchase absent from the list becomes a bought row (its product resolved by name, D13:
  -- no external lookup); a known price joins the owner's history. Names in a stable order, so that two
  -- accounts creating the same products never wait on each other in turn.
  FOR v_line IN SELECT value FROM jsonb_array_elements(v_lines) ORDER BY lower(btrim(value->>'name')),(value->>'line_index')::numeric LOOP
    v_unit_price:=private.receipt_price(v_line->'unit_price'); v_total_price:=private.receipt_price(v_line->'total_price');
    v_quantity:=(v_line->>'quantity')::numeric;
    IF jsonb_typeof(v_line->'target')='object' THEN
      SELECT product_id INTO STRICT v_product FROM public.shopping_list WHERE id=(v_line#>>'{target,shopping_id}')::uuid;
    ELSE
      v_product:=private.shopping_resolve_product(v_line->>'name',NULL,v_line->>'unit');
      INSERT INTO public.shopping_list(user_id,product_id,quantity,unit,is_purchased)
      VALUES(p_user,v_product,trim_scale(v_quantity),btrim(v_line->>'unit'),true) RETURNING * INTO v_after;
      INSERT INTO public.shopping_movements(user_id,command_id,shopping_id,kind,before,version_after)
      VALUES(p_user,p_command,v_after.id,'created',NULL,v_after.stock_version);
      v_changes:=v_changes||jsonb_build_array(private.shopping_change(v_after,'created',trim_scale(v_quantity),'receipt_added'));
    END IF;
    IF v_unit_price IS NOT NULL OR v_total_price IS NOT NULL THEN
      INSERT INTO public.purchase_prices(user_id,command_id,receipt_scan_id,product_id,quantity,unit,unit_price,total_price,currency,purchased_on,store)
      VALUES(p_user,p_command,v_scan.id,v_product,trim_scale(v_quantity),btrim(v_line->>'unit'),v_unit_price,v_total_price,v_scan.currency,v_scan.purchased_on,v_scan.store);
    END IF;
  END LOOP;

  UPDATE public.receipt_scans SET state='applied',applied_command_id=p_command,applied_at=now() WHERE id=v_scan.id;
  RETURN v_changes;
END $$;


REVOKE ALL ON FUNCTION private.aisle_order_valid(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.aisle_order_valid(text[]) TO authenticated;
REVOKE ALL ON FUNCTION private.shopping_aggregate(uuid,uuid,uuid,numeric,text,text,text,uuid,bigint) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.shopping_command(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.shopping_reduce(uuid,uuid,public.shopping_list,numeric) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.undo_shopping_command(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.reconcile_receipt(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;

-- V11-05 E6: the API sends a line price only to a database that has it.
CREATE OR REPLACE FUNCTION public.stock_routine_capabilities() RETURNS integer LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$ SELECT 8 $$;
NOTIFY pgrst, 'reload schema';

COMMIT;
