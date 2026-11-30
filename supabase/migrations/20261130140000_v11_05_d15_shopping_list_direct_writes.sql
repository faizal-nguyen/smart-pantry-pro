-- V11-05 D15 (decided 2026-11-22): the shopping list is written by commands only.
--
-- Every writer goes through public.execute_stock_command, SECURITY DEFINER, with the owner's
-- privileges: the list hook, the assistant, menu_add_missing, recipe_add_missing and
-- reconcile_receipt (docs/implementations/V11-05-E1.md and V11-05-E2.md). The historical
-- /api/v1/shopping routes went with V11-06 R9, create_shopping_from_recipe with
-- 20261108160000. authenticated keeps SELECT: the client reads its own rows under RLS.
-- service_role and the owner are unchanged.
--
-- A column grant survives a table REVOKE, so each column is revoked by name. TRUNCATE is
-- already revoked by 20261108160000; it is repeated so the check below stands alone. The
-- migration fails, changing nothing, if anon or authenticated can still write, for instance
-- through another role they belong to.
--
-- Check: supabase/checks/security-ownership.sql ("shopping_direct_writes" is null).
-- Rollback: GRANT INSERT, UPDATE, DELETE ON public.shopping_list TO authenticated;
-- Idempotent.
BEGIN;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.shopping_list FROM PUBLIC, anon, authenticated;

DO $$
DECLARE v_column name;
BEGIN
  FOR v_column IN SELECT attname FROM pg_attribute
                  WHERE attrelid = 'public.shopping_list'::regclass AND attnum > 0 AND NOT attisdropped
  LOOP
    EXECUTE format('REVOKE INSERT (%1$I), UPDATE (%1$I) ON public.shopping_list FROM PUBLIC, anon, authenticated', v_column);
  END LOOP;
END $$;

DO $$
DECLARE v_role text;
BEGIN
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF has_table_privilege(v_role, 'public.shopping_list', 'INSERT, UPDATE, DELETE, TRUNCATE')
       OR has_any_column_privilege(v_role, 'public.shopping_list', 'INSERT, UPDATE') THEN
      RAISE EXCEPTION 'D15: % can still write public.shopping_list', v_role;
    END IF;
  END LOOP;
  IF NOT has_table_privilege('authenticated', 'public.shopping_list', 'SELECT') THEN
    RAISE EXCEPTION 'D15: authenticated must keep reading public.shopping_list';
  END IF;
END $$;

COMMIT;
