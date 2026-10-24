-- =============================================================================
-- Migration 0006 : devis, factures, avoirs et lignes de document
-- Prérequis : 0001 (types de document et statuts), 0003 (organisations), 0004 (tiers)
-- Contenu :
--   * documents commerciaux avec numérotation par organisation et exercice
--   * lignes, quantités, prix, remises et taxes figées à l'émission
--   * transitions de brouillon et règles d'immuabilité après émission
--   * les soldes et états de paiement restent calculés par les vues dérivées
-- =============================================================================
SET LOCAL search_path = public, extensions;

-- Devis, factures et avoirs (UC-04). Le brouillon est libre ; après émission, le document est
-- immuable. Les statuts payée, partiellement payée et en retard sont dérivés, voir
-- v_invoice_balances.
CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  doc_type invoice_doc_type NOT NULL DEFAULT 'invoice',
  number text,
  status invoice_status NOT NULL DEFAULT 'draft',
  party_id uuid NOT NULL,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  currency char(3) NOT NULL DEFAULT 'XAF' REFERENCES currencies (code),
  subtotal numeric(18,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_total numeric(18,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  total numeric(18,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  notes text,
  template_version text,
  credited_invoice_id uuid,
  source_quote_id uuid,
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  issued_at timestamptz,
  issued_by uuid REFERENCES users (id),
  sent_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid REFERENCES users (id),
  cancellation_reason text,
  UNIQUE (organization_id, doc_type, number),
  UNIQUE (id, organization_id),
  FOREIGN KEY (party_id, organization_id) REFERENCES business_parties (id, organization_id),
  FOREIGN KEY (credited_invoice_id, organization_id) REFERENCES invoices (id, organization_id),
  FOREIGN KEY (source_quote_id, organization_id) REFERENCES invoices (id, organization_id),
  CONSTRAINT invoices_total_consistency CHECK (total = subtotal + tax_total),
  CONSTRAINT invoices_due_after_issue CHECK (due_date IS NULL OR due_date >= issue_date),
  CONSTRAINT invoices_number_when_issued CHECK (status = 'draft' OR number IS NOT NULL),
  CONSTRAINT invoices_issue_trace CHECK ((status = 'draft') = (issued_at IS NULL) OR status = 'cancelled'),
  CONSTRAINT invoices_cancel_trace CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancellation_reason IS NOT NULL)),
  CONSTRAINT invoices_credit_note_target CHECK ((doc_type = 'credit_note') = (credited_invoice_id IS NOT NULL)),
  CONSTRAINT invoices_quote_source CHECK (source_quote_id IS NULL OR doc_type = 'invoice'),
  CONSTRAINT invoices_sent_after_issue CHECK (sent_at IS NULL OR issued_at IS NOT NULL)
);
CREATE INDEX invoices_org_issue_idx ON invoices (organization_id, issue_date DESC, id);
CREATE INDEX invoices_party_idx ON invoices (party_id);
CREATE INDEX invoices_open_due_idx ON invoices (organization_id, due_date) WHERE status = 'issued' AND doc_type = 'invoice';
CREATE INDEX invoices_credited_idx ON invoices (credited_invoice_id) WHERE credited_invoice_id IS NOT NULL;
-- BEFORE update : Met à jour updated_at à chaque modification.
CREATE TRIGGER invoices_set_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Lignes d'un document commercial. Montants nets et taxes figés par l'application, vérifiés à
-- l'émission contre les totaux.
CREATE TABLE invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  position integer NOT NULL CHECK (position > 0),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 500),
  quantity numeric(18,4) NOT NULL CHECK (quantity > 0),
  unit_price numeric(18,4) NOT NULL CHECK (unit_price >= 0),
  discount_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_rate_percent numeric(7,4) NOT NULL DEFAULT 0 CHECK (tax_rate_percent BETWEEN 0 AND 100),
  tax_rule_id uuid REFERENCES tax_rules (id),
  line_net numeric(18,2) NOT NULL CHECK (line_net >= 0),
  line_tax numeric(18,2) NOT NULL CHECK (line_tax >= 0),
  UNIQUE (invoice_id, position),
  FOREIGN KEY (invoice_id, organization_id) REFERENCES invoices (id, organization_id) ON DELETE CASCADE
);
CREATE INDEX invoice_lines_org_idx ON invoice_lines (organization_id);
CREATE INDEX invoice_lines_tax_rule_idx ON invoice_lines (tax_rule_id) WHERE tax_rule_id IS NOT NULL;
