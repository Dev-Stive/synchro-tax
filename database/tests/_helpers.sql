CREATE FUNCTION pg_temp.expect_error(p_label text, p_sql text, p_state text DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF p_state IS NOT NULL AND SQLSTATE <> p_state THEN
      RAISE EXCEPTION 'FAIL [%]: expected SQLSTATE % but got % (%)', p_label, p_state, SQLSTATE, SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL [%]: statement should have been rejected', p_label;
END;
$$;

CREATE FUNCTION pg_temp.expect_ok(p_label text, p_sql text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'FAIL [%]: unexpected error % (%)', p_label, SQLSTATE, SQLERRM;
END;
$$;

CREATE FUNCTION pg_temp.expect_true(p_label text, p_condition boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_condition IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL [%]: condition is not true', p_label;
  END IF;
END;
$$;
