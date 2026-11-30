-- V11-05 E3 (D6 and D17, decided 2026-11-30): where a lot is kept.
--
-- * public.storage_locations holds the account's locations: three base ones, Frigo, Congélateur
--   and Placard, and the account's own. The account writes it directly under RLS (D17): it may
--   add a location, change its kind or order, and delete it while no lot is in; never rename it.
-- * inventory.location stays the text every writer sends: old clients' direct writes,
--   adjust_inventory, transfer_shopping and the inverse of undo_stock. A trigger derives
--   inventory.location_id from it: a blank text has no location; a base name or a synonym
--   (private.storage_base_locations, the list of packages/shared/src/storage-locations.ts) gives the
--   base location; any other text gives the account's location of that name, of kind 'other',
--   created when first written. The text wins over a location_id written directly.
-- * The composite key (user_id, location_id) keeps a lot on its own account's locations; RESTRICT
--   refuses to delete a location that still holds a lot. Like inventory.user_id, storage_locations
--   has no key to auth.users: a lot whose account is gone still gets its location, and deleting a
--   user from the dashboard is not blocked by a location that still holds lots.
-- * inventory.location is bounded to 100 characters, a direct call of the RPC included. A lot
--   already over the bound stops the migration with their count, changing nothing.
-- * The backfill locks inventory against writes, then suspends the inventory triggers in force,
--   and only them, and gives each its mode back (origin, always or replica). No lot's stock_version,
--   updated_at or stock revision changes: a correction in progress keeps its expected version, and
--   the produce review keeps its reminders. It fails, changing nothing, if a version or a date
--   moved, or if a lot with a text is left without location.
-- Account deletion and export cover the table through private.delete_user_rows and
-- public.export_user_data (any public table with user_id); delete_user_rows erases inventory
-- before storage_locations. Idempotent.
BEGIN;

-- The base locations and the keys each answers to, in display order.
CREATE OR REPLACE FUNCTION private.storage_base_locations()
RETURNS TABLE(ord int, name text, kind text, keys text[])
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
  VALUES (1, 'Frigo', 'fridge', ARRAY['frigo', 'refrigerateur', 'frigidaire']),
         (2, 'Congélateur', 'freezer', ARRAY['congelateur', 'congelo', 'freezer']),
         (3, 'Placard', 'pantry', ARRAY['placard'])
$$;
REVOKE ALL ON FUNCTION private.storage_base_locations() FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.storage_locations(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  name_key text GENERATED ALWAYS AS (public.stock_normalize_name(name)) STORED,
  kind text NOT NULL DEFAULT 'other',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT storage_locations_name CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 100),
  CONSTRAINT storage_locations_kind CHECK (kind IN ('fridge', 'freezer', 'pantry', 'other')),
  CONSTRAINT storage_locations_sort_order CHECK (sort_order BETWEEN 0 AND 10000),
  CONSTRAINT storage_locations_key UNIQUE (user_id, name_key),
  CONSTRAINT storage_locations_owner_id UNIQUE (user_id, id)
);

ALTER TABLE public.storage_locations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS storage_locations_own ON public.storage_locations;
CREATE POLICY storage_locations_own ON public.storage_locations FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
REVOKE ALL ON public.storage_locations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.storage_locations TO authenticated;
GRANT UPDATE (kind, sort_order) ON public.storage_locations TO authenticated;

DO $$
DECLARE v_long bigint;
BEGIN
  SELECT count(*) INTO v_long FROM public.inventory WHERE char_length(location) > 100;
  IF v_long > 0 THEN
    RAISE EXCEPTION 'E3: % lot(s) have a location over 100 characters; shorten them, then run this migration again', v_long;
  END IF;
END $$;

ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS location_id uuid;
CREATE INDEX IF NOT EXISTS inventory_location_idx ON public.inventory(user_id, location_id) WHERE location_id IS NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.inventory'::regclass AND conname = 'inventory_location_fk') THEN
    ALTER TABLE public.inventory ADD CONSTRAINT inventory_location_fk FOREIGN KEY (user_id, location_id)
      REFERENCES public.storage_locations(user_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.inventory'::regclass AND conname = 'inventory_location_length') THEN
    ALTER TABLE public.inventory ADD CONSTRAINT inventory_location_length
      CHECK (location IS NULL OR char_length(location) <= 100) NOT VALID;
  END IF;
END $$;
ALTER TABLE public.inventory VALIDATE CONSTRAINT inventory_location_length;

-- The location a text names for an account, created when first written; null for a blank text.
-- A text over 100 characters is left to inventory_location_length, which refuses the lot.
CREATE OR REPLACE FUNCTION private.storage_location_for(p_user uuid, p_text text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  v_text text := btrim(p_text);
  v_name text; v_kind text; v_id uuid;
BEGIN
  IF v_text IS NULL OR v_text = '' OR char_length(v_text) > 100 THEN RETURN NULL; END IF;
  SELECT b.name, b.kind INTO v_name, v_kind FROM private.storage_base_locations() b
  WHERE public.stock_normalize_name(v_text) = ANY(b.keys);
  IF v_name IS NULL THEN v_name := v_text; v_kind := 'other'; END IF;
  -- FOR SHARE: the location cannot be deleted before the lot that names it is written.
  SELECT l.id INTO v_id FROM public.storage_locations l
  WHERE l.user_id = p_user AND l.name_key = public.stock_normalize_name(v_name) FOR SHARE;
  IF v_id IS NULL THEN
    -- Two writes of a new name at once: the second waits for the first, then reads its location.
    INSERT INTO public.storage_locations(user_id, name, kind) VALUES (p_user, v_name, v_kind)
    ON CONFLICT (user_id, name_key) DO NOTHING RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      SELECT l.id INTO v_id FROM public.storage_locations l
      WHERE l.user_id = p_user AND l.name_key = public.stock_normalize_name(v_name) FOR SHARE;
    END IF;
  END IF;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION private.storage_location_for(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.inventory_derive_location() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  NEW.location_id := private.storage_location_for(NEW.user_id, NEW.location);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.inventory_derive_location() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_before text; v_after text; v_left bigint; v_index int;
  v_names name[]; v_modes text[];
BEGIN
  -- No lot is written between the fingerprint and its check.
  LOCK TABLE public.inventory IN SHARE ROW EXCLUSIVE MODE;
  SELECT array_agg(tgname ORDER BY tgname), array_agg(tgenabled::text ORDER BY tgname) INTO v_names, v_modes
  FROM pg_trigger WHERE tgrelid = 'public.inventory'::regclass AND NOT tgisinternal AND tgenabled <> 'D';
  SELECT md5(coalesce(string_agg(id::text || ':' || stock_version || ':' || updated_at, ',' ORDER BY id), ''))
  INTO v_before FROM public.inventory;

  FOR v_index IN 1 .. coalesce(array_length(v_names, 1), 0) LOOP
    EXECUTE format('ALTER TABLE public.inventory DISABLE TRIGGER %I', v_names[v_index]);
  END LOOP;
  -- One location per account and name, whatever lot creates it first: the order is fixed.
  PERFORM private.storage_location_for(l.user_id, l.location)
  FROM (SELECT user_id, location FROM public.inventory
        WHERE nullif(btrim(location), '') IS NOT NULL
        ORDER BY user_id, btrim(location) COLLATE "C") l;
  UPDATE public.inventory SET location_id = private.storage_location_for(user_id, location)
  WHERE location_id IS DISTINCT FROM private.storage_location_for(user_id, location);
  FOR v_index IN 1 .. coalesce(array_length(v_names, 1), 0) LOOP
    EXECUTE format('ALTER TABLE public.inventory ENABLE %s TRIGGER %I',
      CASE v_modes[v_index] WHEN 'A' THEN 'ALWAYS' WHEN 'R' THEN 'REPLICA' ELSE '' END, v_names[v_index]);
  END LOOP;

  SELECT md5(coalesce(string_agg(id::text || ':' || stock_version || ':' || updated_at, ',' ORDER BY id), ''))
  INTO v_after FROM public.inventory;
  IF v_after IS DISTINCT FROM v_before THEN
    RAISE EXCEPTION 'E3: the backfill changed a lot version or date';
  END IF;
  SELECT count(*) INTO v_left FROM public.inventory WHERE nullif(btrim(location), '') IS NOT NULL AND location_id IS NULL;
  IF v_left > 0 THEN
    RAISE EXCEPTION 'E3: % lot(s) keep a location text without location', v_left;
  END IF;
END $$;

DROP TRIGGER IF EXISTS v11_inventory_location ON public.inventory;
CREATE TRIGGER v11_inventory_location BEFORE INSERT OR UPDATE OF location, location_id ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION private.inventory_derive_location();

COMMIT;
