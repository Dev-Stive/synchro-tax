BEGIN;

DROP POLICY IF EXISTS cnps_sector_risk_groups_delete_scope
  ON public.cnps_sector_risk_groups;
DROP POLICY IF EXISTS cnps_sector_risk_groups_delete
  ON public.cnps_sector_risk_groups;
DROP POLICY IF EXISTS cnps_sector_risk_groups_update_scope
  ON public.cnps_sector_risk_groups;
DROP POLICY IF EXISTS cnps_sector_risk_groups_update
  ON public.cnps_sector_risk_groups;
DROP POLICY IF EXISTS cnps_sector_risk_groups_insert_scope
  ON public.cnps_sector_risk_groups;
DROP POLICY IF EXISTS cnps_sector_risk_groups_insert
  ON public.cnps_sector_risk_groups;

COMMIT;
