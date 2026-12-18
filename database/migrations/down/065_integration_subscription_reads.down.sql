BEGIN;

DROP POLICY IF EXISTS integration_plans_subscribed_organization_read
  ON public.integration_plans;

DROP POLICY IF EXISTS integration_subscriptions_platform_read
  ON public.integration_subscriptions;

COMMIT;
