-- Autorise les lectures de souscriptions par leur organisation et par la plateforme.
-- Les écritures restent indisponibles via l’API Intégrations.
BEGIN;

SET LOCAL search_path = public, extensions;

CREATE POLICY integration_subscriptions_platform_read
  ON public.integration_subscriptions
  FOR SELECT
  TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'));

-- Une organisation peut consulter la fiche du plan réellement rattaché à
-- l’une de ses souscriptions, même si ce plan a depuis été désactivé.
CREATE POLICY integration_plans_subscribed_organization_read
  ON public.integration_plans
  FOR SELECT
  TO guc_app
  USING (
    EXISTS (
      SELECT 1
        FROM public.integration_subscriptions subscription
       WHERE subscription.plan_id = integration_plans.id
         AND subscription.organization_id = ANY (app_organization_ids())
    )
  );

COMMIT;
