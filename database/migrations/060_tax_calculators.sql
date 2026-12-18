-- ============================================================================
-- MIGRATION — Calculateurs typés + exceptions techniques + tests
-- Idempotent
-- ============================================================================

BEGIN;

SET LOCAL search_path = public, extensions;

-- ════════════════════════════════════════════════════════════════════════════
-- 1. TABLE DES CALCULATEURS
-- ════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.tax_calculators (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  kind        text NOT NULL CHECK (kind IN (
    'progressive', 'percentage', 'composite', 'threshold', 'special'
  )),
  config      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ════════════════════════════════════════════════════════════════════════════
-- 2. INSERTION DES 7 CALCULATEURS
-- ════════════════════════════════════════════════════════════════════════════
INSERT INTO public.tax_calculators (code, name, description, kind) VALUES
  ('progressive_standard',   'Barème progressif standard',
   'Applique des brackets (from/to/rate) au revenu imposable. Arrondi final half-up.',
   'progressive'),

  ('progressive_with_fixed', 'Barème progressif avec montant fixe',
   'Barème progressif où la 1ère tranche a un montant FIXE (ex. ITS Congo, 1 200 FCFA).',
   'progressive'),

  ('social_contribution',    'Cotisation sociale avec plafond + taux AT',
   'Applique employee_rate et employer_rate (dont AT secteur) sur salaire plafonné.',
   'percentage'),

  ('corporate_tax',          'IS avec minimum de perception et taux réduit',
   'Compare taux réduit (CA < seuil) et minimum (2,2 %/5,5 % du CA), retourne le max.',
   'composite'),

  ('vat_standard',           'TVA avec exonérations, exports et seuil',
   'Gère taux plein, exonérations, exports 0 %, seuil d''assujettissement.',
   'threshold'),

  ('percentage_with_regime', 'Pourcentage avec régime conditionnel',
   'Applique un taux différent selon le régime (simplifié / normal / réel).',
   'composite'),

  ('simple_percentage',      'Pourcentage simple',
   'base × rate. Fallback pour règles symboliques (patente).',
   'percentage')
ON CONFLICT (code) DO NOTHING;

-- ════════════════════════════════════════════════════════════════════════════
-- 3. ALTER tax_rules — colonnes d'exception
-- ════════════════════════════════════════════════════════════════════════════
ALTER TABLE public.tax_rules
  ADD COLUMN IF NOT EXISTS calculator_id uuid REFERENCES public.tax_calculators (id),
  ADD COLUMN IF NOT EXISTS minimum_amount numeric NULL,
  ADD COLUMN IF NOT EXISTS minimum_rate   numeric NULL,
  ADD COLUMN IF NOT EXISTS minimum_base   text    NULL,
  ADD COLUMN IF NOT EXISTS at_rate        numeric NULL,
  ADD COLUMN IF NOT EXISTS reduced_rate   numeric NULL,
  ADD COLUMN IF NOT EXISTS reduced_rate_condition jsonb NULL,
  ADD COLUMN IF NOT EXISTS exemption_rules jsonb NULL;

ALTER TABLE public.tax_rules
  DROP CONSTRAINT IF EXISTS tax_rules_minimum_base_check;
ALTER TABLE public.tax_rules
  ADD CONSTRAINT tax_rules_minimum_base_check
  CHECK (minimum_base IS NULL OR minimum_base IN (
    'turnover', 'monthly_turnover', 'annual_turnover', 'taxable_profit'
  ));

-- ════════════════════════════════════════════════════════════════════════════
-- 4. ALTER tax_rule_test_cases — flag cas d'erreur
-- ════════════════════════════════════════════════════════════════════════════
ALTER TABLE public.tax_rule_test_cases
  ADD COLUMN IF NOT EXISTS is_error_test boolean NOT NULL DEFAULT false;

-- ════════════════════════════════════════════════════════════════════════════
-- 5. UPDATE DES RÈGLES — assignation des calculateurs + config exceptions
-- ════════════════════════════════════════════════════════════════════════════

-- 5.1 IRPP (barème progressif simple) — 5 pays
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'progressive_standard')
WHERE id IN (
  '1cd6de84-ed19-4758-920a-868eba29ebf4',  -- CM IRPP
  '54265202-d50b-4d4a-90e9-0548e060fbd3',  -- GA IRPP
  '3848e790-a235-4473-9dc8-43532bbb71a2',  -- CF IRPP
  '72e79353-c907-4f0b-bb4b-51117844301e',  -- TD IRPP
  '577409f1-dff4-4266-89b1-10aeb9cb5726'   -- GQ Retención
);

-- 5.2 ITS Congo (barème progressif avec fixed 1200)
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'progressive_with_fixed')
WHERE id = 'a6b1d840-cbd1-4bba-827d-c7df013b9fe6';

-- 5.3 Cotisations sociales (plafond + AT)
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'social_contribution')
WHERE id IN (
  '21e3825a-d818-4e69-b463-bc257b6d7f43',  -- CM CNPS
  '86a46f8b-cb5f-4db9-9838-ccce22f0fe08',  -- GA CNSS
  'f0e4b94c-c48b-4140-a0f2-07ff4fd64a08',  -- CF CNSS
  'c7f6d8e4-9fd7-4f21-bda8-488587f74ac7',  -- TD CNPS
  '3361dc0f-0f45-4589-8a25-89992c7d7534',  -- CG CNSS
  '48dbd618-fd7a-4a0f-ab3b-b19b6934beaa'   -- GQ INSESO
);

-- 5.4 CNPS CM : ajouter at_rate par défaut 0 (legacy 12 % préservé)
--     Le 12 % actuel = 4.2 pension + 7 PF + 0.8 AT implicite
UPDATE public.tax_rules
SET at_rate = 0
WHERE id = '21e3825a-d818-4e69-b463-bc257b6d7f43';

-- 5.5 TVA (vat_standard avec exonérations/export/seuil)
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'vat_standard')
WHERE id IN (
  '6dceee39-daf0-42ca-b6ad-dd66d0ea8412',  -- CM TVA
  '1bb5e83d-e0b4-40f5-96fb-39d2aa15cbf2',  -- GA TVA
  '2460b437-df2a-484f-a7ab-b46b1a0fe10c',  -- CF TVA
  '1fb9137e-1888-447f-808a-534b96c4a45d',  -- TD TVA
  '3e575b42-f314-4ff1-a7df-926d767c5adb',  -- GQ IVA
  '0886b01b-7e07-471e-8955-8703cf7ae6b5'   -- CG TVA
);

-- 5.6 IS CM : corporate_tax + minimum 2.2 % + taux réduit
UPDATE public.tax_rules
SET calculator_id       = (SELECT id FROM public.tax_calculators WHERE code = 'corporate_tax'),
    minimum_rate        = 0.022,
    minimum_base        = 'turnover',
    reduced_rate        = 0.275,
    reduced_rate_condition = '{"field":"turnover","op":"<","value":3000000000}'::jsonb
WHERE id = '857f9ee6-9b78-495c-92b1-4a38f9e57d86';

-- 5.7 IS autres pays (taux fixe)
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'simple_percentage')
WHERE id IN (
  '942cd3e3-a0be-4d5f-9ecd-892cd6e892e3',  -- GA IS
  'c33456c2-8333-4d6d-a90a-4d87f5585409',  -- CF IS
  '46b364c4-980b-4a2b-96e5-e8bd192bd4cb',  -- TD IS
  '89038867-fcfc-4db0-90f5-7df57582c040',  -- GQ IS
  '4c22c20d-ce8a-4ca2-b42f-7b267624f118'   -- CG IS
);

-- 5.8 Acompte IS CM : régime simplifié 5.5 % vs normal 2 %
UPDATE public.tax_rules
SET calculator_id       = (SELECT id FROM public.tax_calculators WHERE code = 'percentage_with_regime'),
    reduced_rate        = 0.055,
    reduced_rate_condition = '{"field":"regime","op":"=","value":"simplifie"}'::jsonb
WHERE id = '7fd819a1-7eda-411a-96ea-471698e82585';

-- 5.9 Acompte IS autres pays
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'simple_percentage')
WHERE id IN (
  'b5495442-52ad-4e1c-974b-c76eaa6a50e9',  -- GA
  '8874e240-cbd1-4914-b60b-df62fea484aa',  -- CF
  '83f10f84-65be-44d8-9234-0b1e4d5f73d7',  -- TD
  '93e13550-6d33-4d21-b78f-660a0a3c8e9a',  -- GQ
  '468e8e56-b66c-45ad-bdb4-66594ac3fb36'   -- CG
);

-- 5.10 Patente (symbolique)
UPDATE public.tax_rules SET calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'simple_percentage')
WHERE id IN (
  '31028dac-d625-42d1-a470-7bc3a957f4da',  -- CM
  '36c2815e-9ad1-4b2e-bc4c-bc668d034951',  -- GA
  '16cfbdb3-0f01-473d-80fb-62b4167507be',  -- CF
  '464e77a4-79f9-45bd-8adb-c38e9bd92837',  -- TD
  '867c394e-3ee8-4e5c-9670-d14dae87c3b8',  -- GQ
  '9abda3f7-3ff5-4737-ae28-c65073a5496b'   -- CG
);

-- ════════════════════════════════════════════════════════════════════════════
-- 6. TRIGGER : interdire un minimum_base sans minimum_rate
-- ════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.tax_rules_minimum_coherence()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.minimum_base IS NOT NULL) <> (NEW.minimum_rate IS NOT NULL) THEN
    RAISE EXCEPTION 'minimum_base et minimum_rate doivent être fournis ensemble'
      USING errcode = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tax_rules_minimum_coherence ON public.tax_rules;
CREATE TRIGGER tax_rules_minimum_coherence
  BEFORE INSERT OR UPDATE OF minimum_base, minimum_rate ON public.tax_rules
  FOR EACH ROW EXECUTE FUNCTION public.tax_rules_minimum_coherence();

-- ════════════════════════════════════════════════════════════════════════════
-- 7. VÉRIFICATION
-- ════════════════════════════════════════════════════════════════════════════
SELECT tc.code AS calculator, count(tr.id) AS rules_count
FROM public.tax_calculators tc
LEFT JOIN public.tax_rules tr ON tr.calculator_id = tc.id
GROUP BY tc.code ORDER BY tc.code;

COMMIT;