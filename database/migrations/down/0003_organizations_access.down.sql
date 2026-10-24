-- Retour arrière de 0003_organizations_access : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

DROP TRIGGER IF EXISTS organization_verifications_append_only ON organization_verifications;
DROP TRIGGER IF EXISTS organizations_set_updated_at ON organizations;
DROP INDEX IF EXISTS invitations_pending_idx;
DROP INDEX IF EXISTS platform_role_assignments_active_key;
DROP INDEX IF EXISTS access_grants_role_idx;
DROP INDEX IF EXISTS access_grants_active_key;
DROP INDEX IF EXISTS organization_memberships_user_idx;
DROP INDEX IF EXISTS role_permissions_permission_idx;
DROP INDEX IF EXISTS roles_code_key;
DROP INDEX IF EXISTS organization_verifications_org_idx;
DROP INDEX IF EXISTS organizations_created_by_idx;
DROP INDEX IF EXISTS organizations_niu_active_key;
ALTER TABLE document_sequences DROP CONSTRAINT IF EXISTS document_sequences_organization_fk;
DROP TABLE IF EXISTS invitations CASCADE;
DROP TABLE IF EXISTS platform_role_assignments CASCADE;
DROP TABLE IF EXISTS access_grants CASCADE;
DROP TABLE IF EXISTS organization_memberships CASCADE;
DROP TABLE IF EXISTS role_permissions CASCADE;
DROP TABLE IF EXISTS permissions CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS organization_verifications CASCADE;
DROP TABLE IF EXISTS organizations CASCADE;
DROP TABLE IF EXISTS currencies CASCADE;
