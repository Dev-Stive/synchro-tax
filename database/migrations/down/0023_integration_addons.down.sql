-- Retour arrière de 0023_integration_addons : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

ALTER TABLE payment_providers
  ADD COLUMN IF NOT EXISTS integration_connection_id uuid
    REFERENCES integration_connections (id);

UPDATE payment_providers pp
   SET integration_connection_id = (
     SELECT ic.id
       FROM integration_connections ic
      WHERE ic.provider_id = pp.integration_provider_id
        AND ic.is_enabled = TRUE
      ORDER BY ic.is_primary DESC, ic.sort_order ASC
      LIMIT 1
   )
 WHERE pp.integration_provider_id IS NOT NULL
   AND pp.integration_connection_id IS NULL;

DROP TRIGGER IF EXISTS integration_subscriptions_set_updated_at ON integration_subscriptions;
ALTER TABLE payment_providers DROP CONSTRAINT IF EXISTS payment_providers_enabled_needs_provider;
ALTER TABLE integration_routes DROP COLUMN IF EXISTS route_scope CASCADE;
ALTER TABLE payment_providers DROP COLUMN IF EXISTS integration_provider_id CASCADE;
ALTER TABLE integration_connections DROP COLUMN IF EXISTS sort_order CASCADE;
ALTER TABLE integration_connections DROP COLUMN IF EXISTS is_primary CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS sort_order CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS is_featured CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS is_public CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS contact_url CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS contact_email CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS cover_url CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS logo_url CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS description CASCADE;
ALTER TABLE integration_providers DROP COLUMN IF EXISTS short_summary CASCADE;

CREATE OR REPLACE FUNCTION integration_route_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_code text;
  v_conn_org uuid;
BEGIN
  IF NEW.capability_id IS NOT NULL THEN
    SELECT cap.capability_code, c.organization_id INTO v_code, v_conn_org
    FROM integration_capabilities cap JOIN integration_connections c ON c.id = cap.connection_id
    WHERE cap.id = NEW.capability_id;
    IF v_code IS DISTINCT FROM NEW.capability_code THEN
      RAISE EXCEPTION 'the route capability does not match the capability type' USING ERRCODE = '23514';
    END IF;
    IF v_conn_org IS NOT NULL AND NEW.organization_id IS DISTINCT FROM v_conn_org THEN
      RAISE EXCEPTION 'a connection owned by an organization is routable only for that organization' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TABLE IF EXISTS integration_subscriptions CASCADE;
DROP TABLE IF EXISTS integration_plans CASCADE;

ALTER TABLE integration_connections
  RENAME COLUMN label TO name;
ALTER TABLE integration_connections
  ADD COLUMN IF NOT EXISTS organization_id uuid
    REFERENCES organizations (id);
ALTER TABLE integration_connections
  ADD COLUMN IF NOT EXISTS owner_contact text;

-- Recrée les objets supprimés par les DROP COLUMN ... CASCADE de 0023.
-- Ces objets existaient AVANT 0023 (dans l'état after 0022) et doivent
-- être restaurés pour que l'état après down 0023 = état après 0022.

CREATE INDEX IF NOT EXISTS integration_connections_org_idx
  ON integration_connections (organization_id)
  WHERE organization_id IS NOT NULL;

ALTER TABLE payment_providers
  ADD CONSTRAINT payment_providers_real_needs_connection CHECK (
    is_sandbox OR NOT is_enabled OR integration_connection_id IS NOT NULL
  );

CREATE POLICY read_platform_or_own ON integration_connections
  FOR SELECT TO guc_app
  USING (
    organization_id IS NULL
    OR organization_id = ANY (app_organization_ids())
  );

CREATE POLICY write_own ON integration_connections
  FOR ALL TO guc_app
  USING (organization_id = ANY (app_organization_ids()))
  WITH CHECK (organization_id = ANY (app_organization_ids()));
