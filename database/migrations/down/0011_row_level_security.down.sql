DO $$
DECLARE
  p record;
BEGIN
  FOR p IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    EXECUTE format('ALTER TABLE %I.%I DISABLE ROW LEVEL SECURITY', p.schemaname, p.tablename);
  END LOOP;
END
$$;
DROP FUNCTION IF EXISTS app_organization_ids() CASCADE;
DROP FUNCTION IF EXISTS app_user_id() CASCADE;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM guc_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM guc_app;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM guc_app;
REVOKE USAGE ON SCHEMA public FROM guc_app;
