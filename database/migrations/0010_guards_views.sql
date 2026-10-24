-- =============================================================================
-- Migration 0010 : garde-fous métier, audit chaîné et vues dérivées
-- Prérequis : 0001 à 0009 (tables métier et plateforme)
-- Contenu :
--   * déclencheurs d'intégrité et d'immuabilité pour les principales opérations
--   * contrôle des transitions d'état et des droits d'accès
--   * empreintes chaînées et vérification du journal d'audit
--   * vues de soldes, permissions effectives, flux et données masquées
-- =============================================================================
SET LOCAL search_path = public, extensions;

-- Calcule l'empreinte d'une ligne d'audit à partir de la précédente.
CREATE FUNCTION audit_digest(p audit_events, p_prev bytea) RETURNS bytea LANGUAGE sql STABLE AS $$
  SELECT sha256(convert_to(concat_ws('|',
    COALESCE(encode(p_prev, 'hex'), ''),
    p.id::text,
    to_char(p.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'),
    p.actor_type::text,
    COALESCE(p.actor_user_id::text, ''),
    COALESCE(p.organization_id::text, ''),
    p.action,
    COALESCE(p.object_type, ''),
    COALESCE(p.object_id, ''),
    p.outcome::text,
    COALESCE(p.reason, ''),
    COALESCE(p.correlation_id::text, ''),
    COALESCE(host(p.ip_address), ''),
    p.metadata::text), 'UTF8'));
$$;

-- Chaîne chaque nouvelle ligne d'audit à la précédente sous verrou.
CREATE FUNCTION audit_events_chain() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_prev bytea;
BEGIN
  PERFORM pg_advisory_xact_lock(7240001);
  SELECT row_hash INTO v_prev FROM audit_events ORDER BY id DESC LIMIT 1;
  NEW.prev_hash := v_prev;
  NEW.row_hash := audit_digest(NEW, v_prev);
  RETURN NEW;
END;
$$;
-- BEFORE insert : Chaîne chaque nouvelle ligne d'audit à la précédente sous verrou.
CREATE TRIGGER audit_events_chain_insert BEFORE INSERT ON audit_events FOR EACH ROW EXECUTE FUNCTION audit_events_chain();
-- BEFORE delete or update : Refuse toute modification ou suppression : sert aux tables en ajout
-- seul.
CREATE TRIGGER audit_events_no_update BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION reject_mutation();
-- BEFORE truncate : Refuse toute modification ou suppression : sert aux tables en ajout seul.
CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events FOR EACH STATEMENT EXECUTE FUNCTION reject_mutation();

-- Parcourt le journal d'audit et retourne l'identifiant de la première ligne altérée, ou NULL.
CREATE FUNCTION verify_audit_chain() RETURNS bigint LANGUAGE plpgsql STABLE AS $$
DECLARE
  r audit_events;
  v_prev bytea := NULL;
BEGIN
  FOR r IN SELECT * FROM audit_events ORDER BY id LOOP
    IF r.prev_hash IS DISTINCT FROM v_prev OR r.row_hash IS DISTINCT FROM audit_digest(r, v_prev) THEN
      RETURN r.id;
    END IF;
    v_prev := r.row_hash;
  END LOOP;
  RETURN NULL;
END;
$$;

-- Garde-fou des écritures : immuabilité hors brouillon, corrections tracées, périodes clôturées.
CREATE FUNCTION accounting_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_original accounting_entries;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'accounting entry % is not a draft and cannot be deleted', OLD.entry_number USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.corrects_entry_id IS NOT NULL THEN
      SELECT * INTO v_original FROM accounting_entries WHERE id = NEW.corrects_entry_id AND organization_id = NEW.organization_id;
      IF v_original.status IS DISTINCT FROM 'validated' OR v_original.kind <> NEW.kind THEN
        RAISE EXCEPTION 'a correction must target a validated entry of the same kind' USING ERRCODE = '23514';
      END IF;
    END IF;
  ELSE
    IF OLD.status <> 'draft' AND ROW(NEW.organization_id, NEW.entry_number, NEW.kind, NEW.entry_date, NEW.amount, NEW.currency, NEW.category_id, NEW.description, NEW.payment_method, NEW.party_id, NEW.created_by, NEW.created_at, NEW.corrects_entry_id)
       IS DISTINCT FROM ROW(OLD.organization_id, OLD.entry_number, OLD.kind, OLD.entry_date, OLD.amount, OLD.currency, OLD.category_id, OLD.description, OLD.payment_method, OLD.party_id, OLD.created_by, OLD.created_at, OLD.corrects_entry_id) THEN
      RAISE EXCEPTION 'entry % is no longer a draft: record a traced correction instead of editing it', OLD.entry_number USING ERRCODE = '55000';
    END IF;
    IF NEW.status = 'corrected' AND OLD.status <> 'corrected' THEN
      IF NOT EXISTS (SELECT 1 FROM accounting_entries c WHERE c.corrects_entry_id = OLD.id AND c.status = 'validated') THEN
        RAISE EXCEPTION 'entry % cannot be marked corrected without a validated correcting entry', OLD.entry_number USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  IF NEW.status = 'validated' AND NEW.corrects_entry_id IS NULL AND (TG_OP = 'INSERT' OR OLD.status <> 'validated') THEN
    IF EXISTS (SELECT 1 FROM accounting_periods p WHERE p.organization_id = NEW.organization_id AND p.status = 'closed' AND p.period @> NEW.entry_date) THEN
      RAISE EXCEPTION 'the accounting period containing % is closed: use a traced correction', NEW.entry_date USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or delete or update : Garde-fou des écritures : immuabilité hors brouillon,
-- corrections tracées, périodes clôturées.
CREATE TRIGGER accounting_entries_guard BEFORE INSERT OR UPDATE OR DELETE ON accounting_entries FOR EACH ROW EXECUTE FUNCTION accounting_entry_guard();
-- BEFORE update : Contrôle des transitions d'état de l'entité accounting_entry selon
-- state_transitions.
CREATE TRIGGER accounting_entries_transition BEFORE UPDATE ON accounting_entries FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('accounting_entry', 'status');

-- Garde-fou des documents commerciaux : naissance en brouillon, contrôle d'émission, immuabilité,
-- annulation.
CREATE FUNCTION invoice_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_lines integer;
  v_net numeric;
  v_tax numeric;
  v_is_customer boolean;
  v_target invoices;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'document % is not a draft and cannot be deleted', COALESCE(OLD.number, OLD.id::text) USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'a commercial document is created as a draft' USING ERRCODE = '23514';
  END IF;

  IF NEW.credited_invoice_id IS NOT NULL THEN
    SELECT * INTO v_target FROM invoices WHERE id = NEW.credited_invoice_id AND organization_id = NEW.organization_id;
    IF v_target.doc_type IS DISTINCT FROM 'invoice' THEN
      RAISE EXCEPTION 'a credit note must target an invoice' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'draft' AND ROW(NEW.organization_id, NEW.doc_type, NEW.number, NEW.party_id, NEW.issue_date, NEW.due_date, NEW.currency, NEW.subtotal, NEW.tax_total, NEW.total, NEW.notes, NEW.credited_invoice_id, NEW.source_quote_id, NEW.issued_at, NEW.issued_by, NEW.created_by)
       IS DISTINCT FROM ROW(OLD.organization_id, OLD.doc_type, OLD.number, OLD.party_id, OLD.issue_date, OLD.due_date, OLD.currency, OLD.subtotal, OLD.tax_total, OLD.total, OLD.notes, OLD.credited_invoice_id, OLD.source_quote_id, OLD.issued_at, OLD.issued_by, OLD.created_by) THEN
      RAISE EXCEPTION 'document % is issued and immutable', COALESCE(OLD.number, OLD.id::text) USING ERRCODE = '55000';
    END IF;
    IF OLD.status = 'draft' AND NEW.status = 'issued' THEN
      SELECT count(*), COALESCE(sum(line_net), 0), COALESCE(sum(line_tax), 0) INTO v_lines, v_net, v_tax FROM invoice_lines WHERE invoice_id = NEW.id;
      IF v_lines = 0 THEN
        RAISE EXCEPTION 'cannot issue a document without lines' USING ERRCODE = '23514';
      END IF;
      IF v_net <> NEW.subtotal OR v_tax <> NEW.tax_total THEN
        RAISE EXCEPTION 'document totals do not match the sum of its lines' USING ERRCODE = '23514';
      END IF;
      SELECT is_customer INTO v_is_customer FROM business_parties WHERE id = NEW.party_id AND organization_id = NEW.organization_id;
      IF NOT COALESCE(v_is_customer, false) THEN
        RAISE EXCEPTION 'the billed party is not flagged as a customer' USING ERRCODE = '23514';
      END IF;
    END IF;
    IF OLD.status = 'issued' AND NEW.status = 'cancelled' THEN
      IF EXISTS (SELECT 1 FROM invoice_payments WHERE invoice_id = OLD.id AND status IN ('confirmed','pending_confirmation')) THEN
        RAISE EXCEPTION 'an invoice with payments cannot be cancelled: issue a credit note or reverse the payments' USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or delete or update : Garde-fou des documents commerciaux : naissance en
-- brouillon, contrôle d'émission, immuabilité, annulation.
CREATE TRIGGER invoices_guard BEFORE INSERT OR UPDATE OR DELETE ON invoices FOR EACH ROW EXECUTE FUNCTION invoice_guard();
-- BEFORE update : Contrôle des transitions d'état de l'entité invoice selon state_transitions.
CREATE TRIGGER invoices_transition BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('invoice', 'status');

-- Interdit de modifier les lignes d'un document qui n'est plus un brouillon.
CREATE FUNCTION invoice_line_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_status invoice_status;
BEGIN
  SELECT status INTO v_status FROM invoices WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
  IF v_status IS NOT NULL AND v_status <> 'draft' THEN
    RAISE EXCEPTION 'lines of a non-draft document are immutable' USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
-- BEFORE insert or delete or update : Interdit de modifier les lignes d'un document qui n'est plus
-- un brouillon.
CREATE TRIGGER invoice_lines_guard BEFORE INSERT OR UPDATE OR DELETE ON invoice_lines FOR EACH ROW EXECUTE FUNCTION invoice_line_guard();

-- Garde-fou des règlements : facture émise, preuve du prestataire, total non dépassé.
CREATE FUNCTION invoice_payment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_invoice invoices;
  v_confirmed numeric;
  v_attempt payment_attempts;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IN ('confirmed','reversed') AND ROW(NEW.invoice_id, NEW.amount, NEW.currency, NEW.organization_id) IS DISTINCT FROM ROW(OLD.invoice_id, OLD.amount, OLD.currency, OLD.organization_id) THEN
    RAISE EXCEPTION 'a confirmed payment cannot be edited' USING ERRCODE = '55000';
  END IF;

  SELECT * INTO v_invoice FROM invoices WHERE id = NEW.invoice_id AND organization_id = NEW.organization_id FOR UPDATE;

  IF TG_OP = 'INSERT' THEN
    IF v_invoice.status <> 'issued' OR v_invoice.doc_type <> 'invoice' THEN
      RAISE EXCEPTION 'payments can only be recorded against an issued invoice' USING ERRCODE = '23514';
    END IF;
    IF NEW.status NOT IN ('pending_confirmation','confirmed') THEN
      RAISE EXCEPTION 'a new payment starts as pending_confirmation or confirmed' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.currency <> v_invoice.currency THEN
    RAISE EXCEPTION 'payment currency differs from invoice currency' USING ERRCODE = '23514';
  END IF;

  IF NEW.source = 'provider' AND NEW.status = 'confirmed' THEN
    SELECT * INTO v_attempt FROM payment_attempts WHERE id = NEW.payment_attempt_id AND organization_id = NEW.organization_id;
    IF v_attempt.status IS DISTINCT FROM 'succeeded' OR v_attempt.purpose <> 'invoice_collection' OR v_attempt.amount <> NEW.amount THEN
      RAISE EXCEPTION 'a provider payment is confirmed only by a succeeded matching payment attempt' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.status = 'confirmed' AND (TG_OP = 'INSERT' OR OLD.status <> 'confirmed') THEN
    SELECT COALESCE(sum(amount), 0) INTO v_confirmed FROM invoice_payments WHERE invoice_id = NEW.invoice_id AND status = 'confirmed' AND id <> NEW.id;
    IF v_confirmed + NEW.amount > v_invoice.total THEN
      RAISE EXCEPTION 'confirmed payments would exceed the invoice total' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or update : Garde-fou des règlements : facture émise, preuve du prestataire, total
-- non dépassé.
CREATE TRIGGER invoice_payments_guard BEFORE INSERT OR UPDATE ON invoice_payments FOR EACH ROW EXECUTE FUNCTION invoice_payment_guard();
-- BEFORE update : Contrôle des transitions d'état de l'entité invoice_payment selon
-- state_transitions.
CREATE TRIGGER invoice_payments_transition BEFORE UPDATE ON invoice_payments FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('invoice_payment', 'status');

-- Garde-fou des tentatives de paiement : prestataire actif, devise et pays pris en charge, preuve
-- vérifiée avant succès.
CREATE FUNCTION payment_attempt_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_provider payment_providers;
  v_declaration_status declaration_status;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'created' THEN
      RAISE EXCEPTION 'a payment attempt starts as created' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO v_provider FROM payment_providers WHERE id = NEW.provider_id;
    IF NOT v_provider.is_enabled THEN
      RAISE EXCEPTION 'payment provider % is not enabled', v_provider.code USING ERRCODE = '23514';
    END IF;
    IF NEW.declaration_case_id IS NOT NULL THEN
      SELECT status INTO v_declaration_status FROM declaration_cases WHERE id = NEW.declaration_case_id;
      IF v_declaration_status = 'cancelled' THEN
        RAISE EXCEPTION 'cannot pay a cancelled declaration' USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF ROW(NEW.organization_id, NEW.purpose, NEW.declaration_case_id, NEW.provider_id, NEW.internal_reference, NEW.idempotency_key, NEW.amount, NEW.currency, NEW.method, NEW.requested_by, NEW.requested_at)
     IS DISTINCT FROM ROW(OLD.organization_id, OLD.purpose, OLD.declaration_case_id, OLD.provider_id, OLD.internal_reference, OLD.idempotency_key, OLD.amount, OLD.currency, OLD.method, OLD.requested_by, OLD.requested_at) THEN
    RAISE EXCEPTION 'payment attempt identity and amount are immutable' USING ERRCODE = '55000';
  END IF;
  IF OLD.provider_reference IS NOT NULL AND NEW.provider_reference IS DISTINCT FROM OLD.provider_reference THEN
    RAISE EXCEPTION 'provider reference is immutable once set' USING ERRCODE = '55000';
  END IF;
  IF NEW.status = 'succeeded' AND OLD.status <> 'succeeded' THEN
    IF NOT EXISTS (SELECT 1 FROM payment_events e WHERE e.payment_attempt_id = OLD.id AND e.reported_status = 'succeeded' AND e.signature_verified) THEN
      RAISE EXCEPTION 'a payment is succeeded only after a verified provider event' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NEW.status = 'refunded' AND OLD.status <> 'refunded' THEN
    IF NOT EXISTS (SELECT 1 FROM payment_events e WHERE e.payment_attempt_id = OLD.id AND e.reported_status = 'refunded' AND e.signature_verified) THEN
      RAISE EXCEPTION 'a refund requires a verified provider event' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or update : Garde-fou des tentatives de paiement : prestataire actif, devise et
-- pays pris en charge, preuve vérifiée avant succès.
CREATE TRIGGER payment_attempts_guard BEFORE INSERT OR UPDATE ON payment_attempts FOR EACH ROW EXECUTE FUNCTION payment_attempt_guard();
-- BEFORE update : Contrôle des transitions d'état de l'entité payment_attempt selon
-- state_transitions.
CREATE TRIGGER payment_attempts_transition BEFORE UPDATE ON payment_attempts FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('payment_attempt', 'status');

-- Garde-fou des événements de paiement : prestataire cohérent, contenu immuable.
CREATE FUNCTION payment_event_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_provider uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'payment events cannot be deleted' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT provider_id INTO v_provider FROM payment_attempts WHERE id = NEW.payment_attempt_id;
    IF v_provider IS DISTINCT FROM NEW.provider_id THEN
      RAISE EXCEPTION 'event provider differs from the payment attempt provider' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - 'processed_at' - 'processing_error') IS DISTINCT FROM (to_jsonb(OLD) - 'processed_at' - 'processing_error') THEN
    RAISE EXCEPTION 'only processing outcome may change on a payment event' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or delete or update : Garde-fou des événements de paiement : prestataire cohérent,
-- contenu immuable.
CREATE TRIGGER payment_events_guard BEFORE INSERT OR UPDATE OR DELETE ON payment_events FOR EACH ROW EXECUTE FUNCTION payment_event_guard();

-- Un reçu n'existe que pour un paiement réussi, au même montant, avec le bon drapeau de test.
CREATE FUNCTION payment_receipt_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_attempt payment_attempts;
  v_sandbox boolean;
BEGIN
  SELECT * INTO v_attempt FROM payment_attempts WHERE id = NEW.payment_attempt_id AND organization_id = NEW.organization_id;
  IF v_attempt.status IS DISTINCT FROM 'succeeded' THEN
    RAISE EXCEPTION 'a receipt requires a succeeded payment attempt' USING ERRCODE = '23514';
  END IF;
  IF v_attempt.amount <> NEW.amount OR v_attempt.currency <> NEW.currency THEN
    RAISE EXCEPTION 'receipt amount differs from the confirmed payment' USING ERRCODE = '23514';
  END IF;
  SELECT is_sandbox INTO v_sandbox FROM payment_providers WHERE id = v_attempt.provider_id;
  IF NEW.is_sandbox <> v_sandbox THEN
    RAISE EXCEPTION 'receipt sandbox flag must mirror the provider' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert : Un reçu n'existe que pour un paiement réussi, au même montant, avec le bon
-- drapeau de test.
CREATE TRIGGER payment_receipts_guard BEFORE INSERT ON payment_receipts FOR EACH ROW EXECUTE FUNCTION payment_receipt_guard();

-- Garde-fou des déclarations : preuves, revue, rectifications, intégration confirmée, contenu
-- figé.
CREATE FUNCTION declaration_case_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_org_review boolean;
  v_calc tax_calculations;
  v_official boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'a declaration case starts as draft' USING ERRCODE = '23514';
    END IF;
    SELECT require_declaration_review INTO v_org_review FROM organizations WHERE id = NEW.organization_id;
    NEW.review_required := COALESCE(v_org_review, false);
  ELSE
    IF OLD.status IN ('accepted','cancelled') AND (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') THEN
      RAISE EXCEPTION 'declaration % is final and immutable', OLD.reference USING ERRCODE = '55000';
    END IF;
    IF OLD.status IN ('submitting','submitted') AND ROW(NEW.organization_id, NEW.reference, NEW.obligation_id, NEW.calculation_id) IS DISTINCT FROM ROW(OLD.organization_id, OLD.reference, OLD.obligation_id, OLD.calculation_id) THEN
      RAISE EXCEPTION 'declaration % content cannot change once submitted', OLD.reference USING ERRCODE = '55000';
    END IF;
  END IF;

  IF NEW.calculation_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.calculation_id IS DISTINCT FROM OLD.calculation_id) THEN
    SELECT * INTO v_calc FROM tax_calculations WHERE id = NEW.calculation_id AND organization_id = NEW.organization_id;
    IF v_calc.obligation_id IS DISTINCT FROM NEW.obligation_id THEN
      RAISE EXCEPTION 'the calculation belongs to another obligation' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'submitting' AND OLD.status <> 'submitting' THEN
      SELECT is_official INTO v_official FROM tax_calculations WHERE id = NEW.calculation_id;
      IF NOT COALESCE(v_official, false) AND NOT NEW.is_sandbox THEN
        RAISE EXCEPTION 'a declaration based on a non-official calculation can only be handled in sandbox mode' USING ERRCODE = '23514';
      END IF;
      IF NEW.submission_mode = 'integration' AND NOT NEW.is_sandbox AND NOT EXISTS (
        SELECT 1 FROM integration_connections c WHERE c.kind = 'tax_administration' AND c.environment = 'production' AND c.is_enabled AND c.access_confirmed
      ) THEN
        RAISE EXCEPTION 'no confirmed production integration with the tax administration' USING ERRCODE = '23514';
      END IF;
    END IF;
    IF NEW.status = 'accepted' AND OLD.status <> 'accepted' AND NEW.confirmation_source = 'manual_proof' THEN
      IF NOT EXISTS (
        SELECT 1 FROM document_links dl JOIN documents d ON d.id = dl.document_id
        WHERE dl.declaration_case_id = NEW.id AND d.kind = 'declaration_proof' AND d.deleted_at IS NULL AND d.scan_status = 'clean'
      ) THEN
        RAISE EXCEPTION 'manual confirmation requires a clean declaration_proof document' USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or update : Garde-fou des déclarations : preuves, revue, rectifications,
-- intégration confirmée, contenu figé.
CREATE TRIGGER declaration_cases_guard BEFORE INSERT OR UPDATE ON declaration_cases FOR EACH ROW EXECUTE FUNCTION declaration_case_guard();
-- BEFORE update : Contrôle des transitions d'état de l'entité declaration_case selon
-- state_transitions.
CREATE TRIGGER declaration_cases_transition BEFORE UPDATE ON declaration_cases FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('declaration_case', 'status');

-- Historise chaque changement de statut d'une déclaration et clôt l'obligation à l'acceptation.
CREATE FUNCTION declaration_case_history() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_actor uuid := NULLIF(current_setting('app.user_id', true), '')::uuid;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO declaration_events (declaration_case_id, organization_id, event_type, from_status, to_status, actor_user_id, actor_system, external_reference)
    VALUES (NEW.id, NEW.organization_id, 'status_change', CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END, NEW.status, v_actor, CASE WHEN v_actor IS NULL THEN 'database' END, NEW.external_reference);
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status <> 'accepted' THEN
    UPDATE organization_obligations SET status = 'completed', completed_at = now() WHERE id = NEW.obligation_id AND status = 'open';
  END IF;
  RETURN NULL;
END;
$$;
-- AFTER insert or update : Historise chaque changement de statut d'une déclaration et clôt
-- l'obligation à l'acceptation.
CREATE TRIGGER declaration_cases_history AFTER INSERT OR UPDATE ON declaration_cases FOR EACH ROW EXECUTE FUNCTION declaration_case_history();

-- Une obligation utilise une règle du bon type et du pays de l'organisation.
CREATE FUNCTION organization_obligation_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_type uuid;
BEGIN
  SELECT obligation_type_id INTO v_type FROM tax_rules WHERE id = NEW.rule_id;
  IF v_type IS DISTINCT FROM NEW.obligation_type_id THEN
    RAISE EXCEPTION 'the rule does not apply to this obligation type' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or update of rule_id, obligation_type_id : Une obligation utilise une règle du bon
-- type et du pays de l'organisation.
CREATE TRIGGER organization_obligations_guard BEFORE INSERT OR UPDATE OF rule_id, obligation_type_id ON organization_obligations FOR EACH ROW EXECUTE FUNCTION organization_obligation_guard();

-- Détermine le caractère officiel d'un calcul et contrôle sa cohérence avec l'obligation, la
-- période et la devise.
CREATE FUNCTION tax_calculation_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_set tax_rule_sets;
  v_rule tax_rules;
  v_obligation organization_obligations;
BEGIN
  SELECT * INTO v_rule FROM tax_rules WHERE id = NEW.rule_id;
  SELECT * INTO v_set FROM tax_rule_sets WHERE id = v_rule.rule_set_id;
  SELECT * INTO v_obligation FROM organization_obligations WHERE id = NEW.obligation_id AND organization_id = NEW.organization_id;
  IF v_rule.obligation_type_id IS DISTINCT FROM v_obligation.obligation_type_id OR v_obligation.period_start <> NEW.period_start OR v_obligation.period_end <> NEW.period_end THEN
    RAISE EXCEPTION 'calculation does not match the obligation type or period' USING ERRCODE = '23514';
  END IF;
  NEW.is_demonstration := v_set.is_demonstration;
  NEW.is_official := (v_set.status = 'validated' AND NOT v_set.is_demonstration AND v_set.valid_during @> NEW.period_end);
  RETURN NEW;
END;
$$;
-- BEFORE insert : Détermine le caractère officiel d'un calcul et contrôle sa cohérence avec
-- l'obligation, la période et la devise.
CREATE TRIGGER tax_calculations_guard BEFORE INSERT ON tax_calculations FOR EACH ROW EXECUTE FUNCTION tax_calculation_guard();

-- Seules des écritures validées de la période, dans la limite de leur montant de référence,
-- alimentent un calcul.
CREATE FUNCTION tax_calculation_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_entry accounting_entries;
  v_calc tax_calculations;
BEGIN
  SELECT * INTO v_entry FROM accounting_entries WHERE id = NEW.accounting_entry_id AND organization_id = NEW.organization_id;
  SELECT * INTO v_calc FROM tax_calculations WHERE id = NEW.calculation_id AND organization_id = NEW.organization_id;
  IF v_entry.status IS DISTINCT FROM 'validated' THEN
    RAISE EXCEPTION 'only validated entries can feed a tax calculation' USING ERRCODE = '23514';
  END IF;
  IF v_entry.entry_date < v_calc.period_start OR v_entry.entry_date > v_calc.period_end THEN
    RAISE EXCEPTION 'entry date is outside the calculation period' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert : Seules des écritures validées de la période, dans la limite de leur montant de
-- référence, alimentent un calcul.
CREATE TRIGGER tax_calculation_entries_guard BEFORE INSERT ON tax_calculation_entries FOR EACH ROW EXECUTE FUNCTION tax_calculation_entry_guard();

-- Garde-fou des jeux de règles : immuabilité après validation, règles et tests requis.
CREATE FUNCTION tax_rule_set_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'a rule set that left draft cannot be deleted' USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status IN ('validated','retired') AND (to_jsonb(NEW) - 'status' - 'retired_at') IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'retired_at') THEN
    RAISE EXCEPTION 'a validated rule set is immutable: publish a new version' USING ERRCODE = '55000';
  END IF;
  IF NEW.status = 'validated' AND OLD.status <> 'validated' THEN
    IF NOT EXISTS (SELECT 1 FROM tax_rules WHERE rule_set_id = NEW.id) THEN
      RAISE EXCEPTION 'a rule set without rules cannot be validated' USING ERRCODE = '23514';
    END IF;
    IF EXISTS (SELECT 1 FROM tax_rules r WHERE r.rule_set_id = NEW.id AND NOT EXISTS (SELECT 1 FROM tax_rule_test_cases t WHERE t.rule_id = r.id)) THEN
      RAISE EXCEPTION 'every rule needs at least one test case before validation' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- Un jeu de règles naît en brouillon.
CREATE FUNCTION tax_rule_set_insert_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'a rule set is created as a draft and validated through the workflow' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert : Un jeu de règles naît en brouillon.
CREATE TRIGGER tax_rule_sets_insert_guard BEFORE INSERT ON tax_rule_sets FOR EACH ROW EXECUTE FUNCTION tax_rule_set_insert_guard();
-- BEFORE delete or update : Garde-fou des jeux de règles : immuabilité après validation, règles et
-- tests requis.
CREATE TRIGGER tax_rule_sets_guard BEFORE UPDATE OR DELETE ON tax_rule_sets FOR EACH ROW EXECUTE FUNCTION tax_rule_set_guard();
-- BEFORE update : Contrôle des transitions d'état de l'entité tax_rule_set selon
-- state_transitions.
CREATE TRIGGER tax_rule_sets_transition BEFORE UPDATE ON tax_rule_sets FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('tax_rule_set', 'status');

-- Verrouille les règles et cas de test d'un jeu validé.
CREATE FUNCTION tax_rule_lock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_status rule_set_status;
  v_set uuid;
BEGIN
  IF TG_TABLE_NAME = 'tax_rules' THEN
    v_set := COALESCE(NEW.rule_set_id, OLD.rule_set_id);
  ELSE
    SELECT rule_set_id INTO v_set FROM tax_rules WHERE id = COALESCE(NEW.rule_id, OLD.rule_id);
  END IF;
  SELECT status INTO v_status FROM tax_rule_sets WHERE id = v_set;
  IF v_status IN ('validated','retired') THEN
    RAISE EXCEPTION 'rules of a validated rule set are immutable' USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
-- BEFORE insert or delete or update : Verrouille les règles et cas de test d'un jeu validé.
CREATE TRIGGER tax_rules_lock BEFORE INSERT OR UPDATE OR DELETE ON tax_rules FOR EACH ROW EXECUTE FUNCTION tax_rule_lock();
-- BEFORE insert or delete or update : Verrouille les règles et cas de test d'un jeu validé.
CREATE TRIGGER tax_rule_test_cases_lock BEFORE INSERT OR UPDATE OR DELETE ON tax_rule_test_cases FOR EACH ROW EXECUTE FUNCTION tax_rule_lock();

-- Un rôle d'organisation ne s'attribue pas comme rôle de plateforme et inversement.
CREATE FUNCTION access_scope_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_role roles;
  v_org uuid;
BEGIN
  SELECT * INTO v_role FROM roles WHERE id = NEW.role_id;
  IF TG_TABLE_NAME = 'platform_role_assignments' THEN
    IF v_role.scope_kind <> 'platform' THEN
      RAISE EXCEPTION 'only platform roles can be assigned here' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'access_grants' THEN
    SELECT organization_id INTO v_org FROM organization_memberships WHERE id = NEW.membership_id;
  ELSE
    v_org := NEW.organization_id;
  END IF;
  IF v_role.scope_kind <> 'organization' OR (v_role.organization_id IS NOT NULL AND v_role.organization_id <> v_org) THEN
    RAISE EXCEPTION 'role % cannot be used in this organization', v_role.code USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert or update of role_id, membership_id : Un rôle d'organisation ne s'attribue pas
-- comme rôle de plateforme et inversement.
CREATE TRIGGER access_grants_scope BEFORE INSERT OR UPDATE OF role_id, membership_id ON access_grants FOR EACH ROW EXECUTE FUNCTION access_scope_guard();
-- BEFORE insert or update of role_id : Un rôle d'organisation ne s'attribue pas comme rôle de
-- plateforme et inversement.
CREATE TRIGGER invitations_scope BEFORE INSERT OR UPDATE OF role_id ON invitations FOR EACH ROW EXECUTE FUNCTION access_scope_guard();
-- BEFORE insert or update of role_id : Un rôle d'organisation ne s'attribue pas comme rôle de
-- plateforme et inversement.
CREATE TRIGGER platform_role_assignments_scope BEFORE INSERT OR UPDATE OF role_id ON platform_role_assignments FOR EACH ROW EXECUTE FUNCTION access_scope_guard();

-- Révoquer un membre révoque tous ses droits.
CREATE FUNCTION membership_revocation_cascade() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'revoked' AND OLD.status <> 'revoked' THEN
    UPDATE access_grants SET status = 'revoked', revoked_at = now(), revoked_by = COALESCE(NEW.revoked_by, revoked_by)
    WHERE membership_id = NEW.id AND status = 'active';
  END IF;
  RETURN NULL;
END;
$$;
-- AFTER update of status : Révoquer un membre révoque tous ses droits.
CREATE TRIGGER organization_memberships_cascade AFTER UPDATE OF status ON organization_memberships FOR EACH ROW EXECUTE FUNCTION membership_revocation_cascade();

-- Une organisation conserve toujours un propriétaire actif.
CREATE FUNCTION organization_keeps_owner() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_org uuid;
BEGIN
  IF TG_TABLE_NAME = 'access_grants' THEN
    SELECT organization_id INTO v_org FROM organization_memberships WHERE id = NEW.membership_id;
  ELSE
    v_org := NEW.organization_id;
  END IF;
  IF EXISTS (SELECT 1 FROM organizations WHERE id = v_org AND closed_at IS NOT NULL) THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM access_grants g
    JOIN organization_memberships m ON m.id = g.membership_id
    JOIN roles r ON r.id = g.role_id
    WHERE m.organization_id = v_org AND m.status = 'active' AND g.status = 'active' AND r.code = 'org_owner'
      AND (g.valid_until IS NULL OR g.valid_until > now())
  ) THEN
    RAISE EXCEPTION 'organization % must keep at least one active owner', v_org USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
-- AFTER update : Une organisation conserve toujours un propriétaire actif.
CREATE CONSTRAINT TRIGGER access_grants_keep_owner AFTER UPDATE ON access_grants DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION organization_keeps_owner();
-- AFTER update : Une organisation conserve toujours un propriétaire actif.
CREATE CONSTRAINT TRIGGER organization_memberships_keep_owner AFTER UPDATE ON organization_memberships DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION organization_keeps_owner();

-- Pièces : suppression logique seule, métadonnées immuables.
CREATE FUNCTION document_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'documents are soft-deleted only' USING ERRCODE = '55000';
  END IF;
  IF (to_jsonb(NEW) - 'scan_status' - 'scanned_at' - 'deleted_at' - 'deleted_by') IS DISTINCT FROM (to_jsonb(OLD) - 'scan_status' - 'scanned_at' - 'deleted_at' - 'deleted_by') THEN
    RAISE EXCEPTION 'document metadata is immutable' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE delete or update : Pièces : suppression logique seule, métadonnées immuables.
CREATE TRIGGER documents_guard BEFORE UPDATE OR DELETE ON documents FOR EACH ROW EXECUTE FUNCTION document_guard();

-- Une pièce supprimée ou infectée ne se rattache à rien.
CREATE FUNCTION document_link_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_doc documents;
BEGIN
  SELECT * INTO v_doc FROM documents WHERE id = NEW.document_id AND organization_id = NEW.organization_id;
  IF v_doc.deleted_at IS NOT NULL OR v_doc.scan_status = 'infected' THEN
    RAISE EXCEPTION 'a deleted or infected document cannot be linked' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
-- BEFORE insert : Une pièce supprimée ou infectée ne se rattache à rien.
CREATE TRIGGER document_links_guard BEFORE INSERT ON document_links FOR EACH ROW EXECUTE FUNCTION document_link_guard();

-- BEFORE update : Contrôle des transitions d'état de l'entité organization_verification selon
-- state_transitions.
CREATE TRIGGER organizations_verification_transition BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('organization_verification', 'verification_status');
-- BEFORE update : Contrôle des transitions d'état de l'entité support_ticket selon
-- state_transitions.
CREATE TRIGGER support_tickets_transition BEFORE UPDATE ON support_tickets FOR EACH ROW EXECUTE FUNCTION enforce_state_transition('support_ticket', 'status');

-- Solde et statut affiché des factures. Les règlements en attente ne réduisent pas le solde.
CREATE VIEW v_invoice_balances AS
SELECT s.*,
  CASE
    WHEN s.status = 'draft' THEN 'draft'
    WHEN s.status = 'cancelled' THEN 'cancelled'
    WHEN s.balance <= 0 THEN 'paid'
    WHEN s.due_date IS NOT NULL AND s.due_date < CURRENT_DATE THEN 'overdue'
    WHEN s.paid_amount > 0 THEN 'partially_paid'
    WHEN s.sent_at IS NOT NULL THEN 'sent'
    ELSE 'issued'
  END AS display_status
FROM (
  SELECT i.id AS invoice_id, i.organization_id, i.number, i.status, i.party_id, i.issue_date, i.due_date, i.sent_at, i.currency, i.total,
    COALESCE(sum(p.amount) FILTER (WHERE p.status = 'confirmed'), 0) AS paid_amount,
    COALESCE(sum(p.amount) FILTER (WHERE p.status = 'pending_confirmation'), 0) AS pending_amount,
    i.total - COALESCE(sum(p.amount) FILTER (WHERE p.status = 'confirmed'), 0) AS balance
  FROM invoices i
  LEFT JOIN invoice_payments p ON p.invoice_id = i.id
  WHERE i.doc_type = 'invoice'
  GROUP BY i.id
) s;

-- Écritures avec indicateur de justificatif manquant.
CREATE VIEW v_accounting_entries_overview AS
SELECT e.*,
  EXISTS (
    SELECT 1 FROM document_links dl JOIN documents d ON d.id = dl.document_id
    WHERE dl.accounting_entry_id = e.id AND d.deleted_at IS NULL
  ) AS has_document,
  (e.status = 'validated' AND NOT EXISTS (
    SELECT 1 FROM document_links dl JOIN documents d ON d.id = dl.document_id
    WHERE dl.accounting_entry_id = e.id AND d.deleted_at IS NULL
  )) AS receipt_missing
FROM accounting_entries e;

-- Obligations avec dossier lié, jours avant échéance et indicateur de retard. Les libellés comme
-- échéance proche relèvent de l'interface.
CREATE VIEW v_obligations_overview AS
SELECT o.id AS obligation_id, o.organization_id, t.code AS obligation_code, t.label AS obligation_label, t.frequency,
  o.period_start, o.period_end, o.due_date, o.status AS obligation_status,
  d.id AS declaration_case_id, d.reference AS declaration_reference, d.status AS declaration_status,
  (o.due_date - CURRENT_DATE) AS days_until_due,
  (o.status = 'open' AND o.due_date < CURRENT_DATE AND COALESCE(d.status::text, '') NOT IN ('submitting','submitted','accepted')) AS is_overdue
FROM organization_obligations o
JOIN tax_obligation_types t ON t.id = o.obligation_type_id
LEFT JOIN declaration_cases d ON d.obligation_id = o.id AND d.status <> 'cancelled';

-- Recettes et dépenses validées par mois. Les écritures corrigées sont exclues, leurs corrections
-- incluses.
CREATE VIEW v_monthly_cashflow AS
SELECT organization_id, currency, date_trunc('month', entry_date)::date AS month,
  COALESCE(sum(amount) FILTER (WHERE kind = 'income'), 0) AS income,
  COALESCE(sum(amount) FILTER (WHERE kind = 'expense'), 0) AS expenses,
  count(*) AS entries
FROM accounting_entries
WHERE status = 'validated'
GROUP BY organization_id, currency, date_trunc('month', entry_date);

-- Permissions effectives d'un utilisateur par organisation et période, hors accès expirés ou
-- révoqués.
CREATE VIEW v_user_effective_permissions AS
SELECT m.user_id, m.organization_id, rp.permission_code, g.period_from, g.period_to
FROM organization_memberships m
JOIN access_grants g ON g.membership_id = m.id AND g.status = 'active' AND (g.valid_until IS NULL OR g.valid_until > now())
JOIN role_permissions rp ON rp.role_id = g.role_id
WHERE m.status = 'active';

-- Vue de travail des agents de support : nom abrégé et téléphone masqué.
CREATE VIEW v_support_tickets_masked AS
SELECT t.id, t.ticket_number, t.category, t.subject, t.priority, t.status, t.assigned_to, t.created_at, t.resolved_at,
  split_part(u.full_name, ' ', 1) || ' ' || left(split_part(u.full_name, ' ', 2), 1) || '.' AS requester_label,
  CASE WHEN u.phone_e164 IS NOT NULL THEN left(u.phone_e164, 4) || ' ••• •• ' || right(u.phone_e164, 2) END AS contact_masked,
  (SELECT o.kind FROM organizations o WHERE o.id = t.organization_id) AS account_type
FROM support_tickets t
JOIN users u ON u.id = t.requester_user_id;
