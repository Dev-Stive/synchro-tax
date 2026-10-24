DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT c.oid::regclass AS rel, c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind IN ('r','v') AND c.relname <> 'schema_migrations' LOOP
    IF r.relkind = 'r' THEN
      EXECUTE format('COMMENT ON TABLE %s IS NULL', r.rel);
    ELSE
      EXECUTE format('COMMENT ON VIEW %s IS NULL', r.rel);
    END IF;
  END LOOP;
  FOR r IN SELECT c.oid::regclass AS rel, a.attname FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped AND c.relname <> 'schema_migrations' LOOP
    EXECUTE format('COMMENT ON COLUMN %s.%I IS NULL', r.rel, r.attname);
  END LOOP;
END
$$;
