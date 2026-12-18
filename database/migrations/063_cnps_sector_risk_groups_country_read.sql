-- The API must be able to resolve CNPS sector rates while respecting the
-- active platform tax-country scope.

BEGIN;

SET LOCAL search_path = public, extensions;

ALTER TABLE public.cnps_sector_risk_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cnps_sector_risk_groups_country_read
  ON public.cnps_sector_risk_groups;

CREATE POLICY cnps_sector_risk_groups_country_read
  ON public.cnps_sector_risk_groups
  AS PERMISSIVE
  FOR SELECT
  TO guc_app
  USING (
    public.app_tax_country_code() IS NULL
    OR country_code = public.app_tax_country_code()
  );

COMMIT;
