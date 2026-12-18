-- Restore application access for the platform-owned integration resources.
-- Connections are globally readable by application services because routing
-- must resolve them for ordinary authenticated transactions. Their writes,
-- plan catalog mutations, and non-organization route mutations are restricted
-- to the existing platform permission.
BEGIN;

SET LOCAL search_path = public, extensions;

-- Migration 0023 removed organization_id with CASCADE, which also removed the
-- old policies. Keep routing reads available while guarding configuration
-- changes at the database boundary.
CREATE POLICY integration_connections_read
  ON public.integration_connections
  FOR SELECT
  TO guc_app
  USING (true);

CREATE POLICY integration_connections_platform_insert
  ON public.integration_connections
  FOR INSERT
  TO guc_app
  WITH CHECK (app_has_platform_permission('platform.manage_integrations'));

CREATE POLICY integration_connections_platform_update
  ON public.integration_connections
  FOR UPDATE
  TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'))
  WITH CHECK (app_has_platform_permission('platform.manage_integrations'));

CREATE POLICY integration_connections_platform_delete
  ON public.integration_connections
  FOR DELETE
  TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'));

-- Active plans remain readable by the catalog. Platform administrators may
-- additionally inspect inactive plans and manage the provider's plan records.
CREATE POLICY integration_plans_platform_read
  ON public.integration_plans
  FOR SELECT
  TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'));

CREATE POLICY integration_plans_platform_insert
  ON public.integration_plans
  FOR INSERT
  TO guc_app
  WITH CHECK (app_has_platform_permission('platform.manage_integrations'));

CREATE POLICY integration_plans_platform_update
  ON public.integration_plans
  FOR UPDATE
  TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'))
  WITH CHECK (app_has_platform_permission('platform.manage_integrations'));

CREATE POLICY integration_plans_platform_delete
  ON public.integration_plans
  FOR DELETE
  TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'));

-- Organization-scoped routes keep the existing write_own policy. Only
-- platform and country route scopes are managed through the platform API.
CREATE POLICY integration_routes_platform_manage
  ON public.integration_routes
  FOR ALL
  TO guc_app
  USING (
    route_scope IN ('platform', 'country')
    AND app_has_platform_permission('platform.manage_integrations')
  )
  WITH CHECK (
    route_scope IN ('platform', 'country')
    AND app_has_platform_permission('platform.manage_integrations')
  );

COMMIT;
