-- ============================================================================
-- CONSOLIDATION — Déplacer formula.total_rate → colonne standard_rate
-- pour corporate_tax et percentage_with_regime
-- Idempotent
-- ============================================================================

BEGIN;

SET LOCAL search_path = public, extensions;

-- 1. Ajouter la colonne standard_rate
ALTER TABLE public.tax_rules
  ADD COLUMN IF NOT EXISTS standard_rate numeric NULL;

-- 2. Migrer formula.total_rate → standard_rate pour les calculateurs concernés
UPDATE public.tax_rules tr
SET standard_rate = (tr.formula ->> 'total_rate')::numeric
FROM public.tax_calculators tc
WHERE tr.calculator_id = tc.id
  AND tc.code IN ('corporate_tax', 'percentage_with_regime')
  AND tr.standard_rate IS NULL
  AND tr.formula ? 'total_rate';

-- 3. Retirer total_rate du formula pour ces mêmes règles
--    (formula devient purement structurel : base + type)
UPDATE public.tax_rules tr
SET formula = tr.formula - 'total_rate'
FROM public.tax_calculators tc
WHERE tr.calculator_id = tc.id
  AND tc.code IN ('corporate_tax', 'percentage_with_regime')
  AND tr.formula ? 'total_rate';

-- 4. Vérification
SELECT
  r.id,
  tc.code AS calculator,
  r.formula ->> 'total_rate' AS formula_total_rate,   -- attendu NULL
  r.standard_rate,                                      -- attendu 0.33
  r.reduced_rate,                                       -- attendu 0.275
  r.minimum_rate                                        -- attendu 0.022
FROM public.tax_rules r
JOIN public.tax_calculators tc ON tc.id = r.calculator_id
WHERE tc.code IN ('corporate_tax', 'percentage_with_regime');

COMMIT;