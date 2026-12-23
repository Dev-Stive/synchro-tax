-- Allow the tax API to manage Cameroon CNPS sectors only inside an active
-- Cameroon tax scope. The controller independently requires platform.validate_rules.

BEGIN;

SET LOCAL search_path = public, extensions;

CREATE POLICY cnps_sector_risk_groups_insert
  ON public.cnps_sector_risk_groups
  AS PERMISSIVE
  FOR INSERT
  TO guc_app
  WITH CHECK (true);

CREATE POLICY cnps_sector_risk_groups_insert_scope
  ON public.cnps_sector_risk_groups
  AS RESTRICTIVE
  FOR INSERT
  TO guc_app
  WITH CHECK (
    public.app_tax_country_code() = 'CM'
    AND country_code = public.app_tax_country_code()
  );

CREATE POLICY cnps_sector_risk_groups_update
  ON public.cnps_sector_risk_groups
  AS PERMISSIVE
  FOR UPDATE
  TO guc_app
  USING (true)
  WITH CHECK (true);

CREATE POLICY cnps_sector_risk_groups_update_scope
  ON public.cnps_sector_risk_groups
  AS RESTRICTIVE
  FOR UPDATE
  TO guc_app
  USING (
    public.app_tax_country_code() = 'CM'
    AND country_code = public.app_tax_country_code()
  )
  WITH CHECK (
    public.app_tax_country_code() = 'CM'
    AND country_code = public.app_tax_country_code()
  );

CREATE POLICY cnps_sector_risk_groups_delete
  ON public.cnps_sector_risk_groups
  AS PERMISSIVE
  FOR DELETE
  TO guc_app
  USING (true);

CREATE POLICY cnps_sector_risk_groups_delete_scope
  ON public.cnps_sector_risk_groups
  AS RESTRICTIVE
  FOR DELETE
  TO guc_app
  USING (
    public.app_tax_country_code() = 'CM'
    AND country_code = public.app_tax_country_code()
  );

COMMIT;
