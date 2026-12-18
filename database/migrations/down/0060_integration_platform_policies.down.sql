-- Roll back platform access policies for integration configuration resources.
BEGIN;

SET LOCAL search_path = public, extensions;

DROP POLICY IF EXISTS integration_routes_platform_manage
  ON public.integration_routes;

DROP POLICY IF EXISTS integration_plans_platform_delete
  ON public.integration_plans;
DROP POLICY IF EXISTS integration_plans_platform_update
  ON public.integration_plans;
DROP POLICY IF EXISTS integration_plans_platform_insert
  ON public.integration_plans;
DROP POLICY IF EXISTS integration_plans_platform_read
  ON public.integration_plans;

DROP POLICY IF EXISTS integration_connections_platform_delete
  ON public.integration_connections;
DROP POLICY IF EXISTS integration_connections_platform_update
  ON public.integration_connections;
DROP POLICY IF EXISTS integration_connections_platform_insert
  ON public.integration_connections;
DROP POLICY IF EXISTS integration_connections_read
  ON public.integration_connections;

COMMIT;
