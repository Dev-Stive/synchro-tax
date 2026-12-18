-- ============================================================================
-- MIGRATION — Résolution des 4 points de vigilance
-- 1. Table secteur → groupe de risque CNPS
-- 2. Règle CNPS avec at_rate dynamique
-- 3. Arrondi IRPP configuré
-- 4. Tests d'erreur adaptés
-- Idempotent
-- ============================================================================

BEGIN;

SET LOCAL search_path = public, extensions;

-- ════════════════════════════════════════════════════════════════════════════
-- 1. TABLE DE CORRESPONDANCE SECTEUR → GROUPE DE RISQUE CNPS
-- ════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.cnps_sector_risk_groups (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code char(2) NOT NULL DEFAULT 'CM',
  sector_code text NOT NULL,
  sector_label text NOT NULL,
  risk_group  char(1) NOT NULL CHECK (risk_group IN ('A','B','C')),
  at_rate     numeric NOT NULL CHECK (at_rate IN (0.0175, 0.025, 0.05)),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_code, sector_code)
);

-- Insertion des secteurs (groupes A, B, C)
INSERT INTO public.cnps_sector_risk_groups (sector_code, sector_label, risk_group, at_rate) VALUES
  -- GROUPE A — faible risque (1,75%)
  ('banque',            'Banques et établissements financiers', 'A', 0.0175),
  ('assurance',         'Assurances', 'A', 0.0175),
  ('commerce',          'Commerce de gros et de détail', 'A', 0.0175),
  ('publicite',         'Agences de publicité', 'A', 0.0175),
  ('expertise_comptable','Expertise comptable et audit', 'A', 0.0175),
  ('cabinet_juridique', 'Cabinets juridiques et notariaux', 'A', 0.0175),
  ('assistance_technique','Assistance technique aux entreprises', 'A', 0.0175),
  ('agriculture',       'Agriculture et activités assimilées', 'A', 0.0175),
  ('hotellerie',        'Hôtellerie et restauration', 'A', 0.0175),
  ('enseignement_prive','Enseignement privé', 'A', 0.0175),
  ('services_bureaux',  'Services de bureaux et administration', 'A', 0.0175),

  -- GROUPE B — risque moyen (2,50%)
  ('btp',               'Bâtiment et travaux publics (BTP)', 'B', 0.025),
  ('gardiennage',       'Gardiennage et sécurité', 'B', 0.025),
  ('electricite',       'Production et distribution d''électricité', 'B', 0.025),
  ('fabrication',       'Fabrication et industrie manufacturière', 'B', 0.025),
  ('transport',         'Transport et logistique', 'B', 0.025),
  ('mecanique',         'Ateliers mécaniques', 'B', 0.025),

  -- GROUPE C — risque élevé (5,00%)
  ('mines',             'Mines et carrières', 'C', 0.05),
  ('construction',      'Construction lourde et génie civil', 'C', 0.05),
  ('chimie',            'Industrie chimique et pétrochimique', 'C', 0.05),
  ('metallurgie',       'Métallurgie et travail des métaux', 'C', 0.05)
ON CONFLICT (country_code, sector_code) DO NOTHING;

-- ════════════════════════════════════════════════════════════════════════════
-- 2. MISE À JOUR DE LA RÈGLE CNPS CM — at_rate dynamique + régime
-- ════════════════════════════════════════════════════════════════════════════
-- L'ancien total_rate 0.162 est remplacé par une config dynamique :
--   - pension_employee = 0.042 (inchangé)
--   - pension_employer = 0.042 (inchangé)
--   - pf_rate = 0.07 (général) / 0.0565 (agricole) / 0.037 (enseignement)
--   - at_rate = dérivé du secteur via cnps_sector_risk_groups
UPDATE public.tax_rules
SET formula = jsonb_build_object(
  'type', 'composite_social',
  'currency', 'XAF',
  'pension_employee_rate', 0.042,
  'pension_employer_rate', 0.042,
  'pf_rates', jsonb_build_object(
    'general', 0.07,
    'agricole', 0.0565,
    'enseignement_prive', 0.037
  ),
  'at_rate_source', 'sector_lookup',
  'ceiling_monthly', 750000,
  'at_no_ceiling', true
),
  calculator_id = (SELECT id FROM public.tax_calculators WHERE code = 'social_contribution')
WHERE id = '21e3825a-d818-4e69-b463-bc257b6d7f43';

-- ════════════════════════════════════════════════════════════════════════════
-- 3. ARRONDI IRPP — configurer le calculateur progressive_standard
-- ════════════════════════════════════════════════════════════════════════════
-- Ajouter un champ round_input_to dans la config du calculateur
UPDATE public.tax_calculators
SET config = jsonb_set(
  COALESCE(config, '{}'::jsonb),
  '{round_input_to}',
  '1000'::jsonb
)
WHERE code = 'progressive_standard';

-- Mettre à jour la config des calculateurs progressifs avec l'arrondi CGI
UPDATE public.tax_calculators
SET config = jsonb_set(
  COALESCE(config, '{}'::jsonb),
  '{rounding_rule}',
  '"floor_to_thousand"'::jsonb
)
WHERE code IN ('progressive_standard', 'progressive_with_fixed');

-- ════════════════════════════════════════════════════════════════════════════
-- 4. TESTS D'ERREUR — vérifier si le moteur les supporte
-- ════════════════════════════════════════════════════════════════════════════
-- Si le moteur ne gère PAS {error: CODE}, désactiver les tests d'erreur
-- (à exécuter manuellement après vérification)
--
-- UPDATE public.tax_rule_test_cases
-- SET is_error_test = false
-- WHERE is_error_test = true;

-- ════════════════════════════════════════════════════════════════════════════
-- 5. MISE À JOUR DES TESTS CNPS — ajouter le secteur
-- ════════════════════════════════════════════════════════════════════════════
-- Les tests existants sans secteur utilisent le groupe A par défaut (1,75%)
-- Le test "secteur agricole" est mis à jour avec le bon calcul :
--   60 000 × (4,2% + 5,65% + 1,75%) = 60 000 × 11,60% = 6 960
--   employee = 60 000 × 4,2% = 2 520
--   employer = 60 000 × (4,2% + 5,65% + 1,75%) = 6 960 - 2 520 = 4 440
UPDATE public.tax_rule_test_cases
SET inputs = '{"country_code":"CM","gross_salary":60000,"sector":"agriculture","risk_group":"A"}'::jsonb,
    expected = '{"total_amount":6960,"employee_amount":2520,"employer_amount":4440}'::jsonb
WHERE rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
  AND name LIKE '%agricole%';

-- Mise à jour du test SMIG (groupe A par défaut)
UPDATE public.tax_rule_test_cases
SET inputs = '{"country_code":"CM","gross_salary":60000,"sector":"commerce","risk_group":"A"}'::jsonb,
    expected = '{"total_amount":6960,"employee_amount":2520,"employer_amount":4440}'::jsonb
WHERE rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
  AND name LIKE '%SMIG%';

-- Mise à jour du test plafond 750 000 (groupe A)
UPDATE public.tax_rule_test_cases
SET inputs = '{"country_code":"CM","gross_salary":750000,"sector":"commerce","risk_group":"A"}'::jsonb,
    expected = '{"total_amount":97125,"employee_amount":31500,"employer_amount":65625}'::jsonb
WHERE rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
  AND name LIKE '%plafond exact%';

-- Mise à jour du test au-dessus plafond 1 000 000 (groupe A, AT sur salaire entier)
UPDATE public.tax_rule_test_cases
SET inputs = '{"country_code":"CM","gross_salary":1000000,"sector":"commerce","risk_group":"A"}'::jsonb,
    expected = '{"total_amount":107000,"employee_amount":31500,"employer_amount":75500}'::jsonb
WHERE rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
  AND name LIKE '%au-dessus plafond%';

-- ════════════════════════════════════════════════════════════════════════════
-- 6. VÉRIFICATION
-- ════════════════════════════════════════════════════════════════════════════
SELECT 'cnps_sectors' AS t, count(*) FROM public.cnps_sector_risk_groups
UNION ALL
SELECT 'calculators_with_rounding', count(*) FROM public.tax_calculators
  WHERE config ? 'round_input_to';

COMMIT;