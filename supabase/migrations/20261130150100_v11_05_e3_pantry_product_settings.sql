-- V11-05 E3 (D4 and D17, decided 2026-11-30): the account's settings for a product.
--
-- * A product may be a staple (always have some), have a minimum with its unit (« garder au moins
--   2 paquets »), or both. An empty setting is not kept: the client deletes the row instead.
-- * The products catalogue is shared and users cannot change it (20261108160000), so these
--   settings live here, one row per account and product, written by the account directly under
--   RLS (D17). The client inserts, updates and deletes the three setting columns only: account,
--   product, version and dates are out of its reach.
-- * settings_version is bumped by each change: the client writes on the version it read, so a
--   change made elsewhere is never overwritten silently.
-- * This step stores and shows the setting; the comparison with the stock and the restock
--   suggestions come with E7. The duration after opening and the packaging equivalence come with
--   E4 and E9.
-- Account deletion and export cover the table through private.delete_user_rows and
-- public.export_user_data (any public table with user_id). Idempotent.
BEGIN;

CREATE TABLE IF NOT EXISTS public.pantry_product_settings(
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  is_staple boolean NOT NULL DEFAULT false,
  min_quantity numeric,
  min_unit text,
  settings_version bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pantry_product_settings_pkey PRIMARY KEY (user_id, product_id),
  CONSTRAINT pantry_product_settings_minimum CHECK ((min_quantity IS NULL) = (min_unit IS NULL)),
  CONSTRAINT pantry_product_settings_quantity CHECK (min_quantity IS NULL OR (min_quantity > 0 AND min_quantity <= 100000)),
  CONSTRAINT pantry_product_settings_unit CHECK (min_unit IS NULL OR char_length(min_unit) BETWEEN 1 AND 40),
  CONSTRAINT pantry_product_settings_useful CHECK (is_staple OR min_quantity IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS pantry_product_settings_product_idx ON public.pantry_product_settings(product_id);

-- The unit is trimmed; an update bumps the version and the date.
CREATE OR REPLACE FUNCTION private.pantry_product_settings_write() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  NEW.min_unit := btrim(NEW.min_unit);
  IF TG_OP = 'UPDATE' THEN
    NEW.settings_version := OLD.settings_version + 1;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.pantry_product_settings_write() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pantry_product_settings_write ON public.pantry_product_settings;
CREATE TRIGGER pantry_product_settings_write BEFORE INSERT OR UPDATE ON public.pantry_product_settings
  FOR EACH ROW EXECUTE FUNCTION private.pantry_product_settings_write();

ALTER TABLE public.pantry_product_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pantry_product_settings_own ON public.pantry_product_settings;
CREATE POLICY pantry_product_settings_own ON public.pantry_product_settings FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
REVOKE ALL ON public.pantry_product_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.pantry_product_settings TO authenticated;
GRANT INSERT (user_id, product_id, is_staple, min_quantity, min_unit) ON public.pantry_product_settings TO authenticated;
GRANT UPDATE (is_staple, min_quantity, min_unit) ON public.pantry_product_settings TO authenticated;

COMMIT;
