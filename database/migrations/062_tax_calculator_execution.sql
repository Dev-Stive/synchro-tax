-- Align calculator metadata and persisted acceptance scenarios with the
-- executable tax-engine contract. Safe to re-run.

BEGIN;

SET LOCAL search_path = public, extensions;

UPDATE public.tax_rules
   SET exemption_rules = COALESCE(exemption_rules, '{}'::jsonb)
       || jsonb_build_object(
            'annualTurnoverInput', 'annual_turnover',
            'annualTurnoverThreshold', 50000000
          )
 WHERE id = '6dceee39-daf0-42ca-b6ad-dd66d0ea8412';

UPDATE public.tax_rule_test_cases
   SET inputs = inputs || '{"annual_turnover":60000000}'::jsonb
 WHERE name = 'TVA Cameroun — vente 100 000 FCFA'
   AND rule_id = '6dceee39-daf0-42ca-b6ad-dd66d0ea8412'
   AND NOT inputs ? 'annual_turnover';

INSERT INTO public.tax_rule_test_cases (rule_id, name, inputs, expected)
SELECT '6dceee39-daf0-42ca-b6ad-dd66d0ea8412',
       scenarios.name,
       scenarios.inputs::jsonb,
       scenarios.expected::jsonb
  FROM (VALUES
    (
      'TVA Cameroun — chiffre d’affaires sous le seuil',
      '{"country_code":"CM","amount_ht":100000,"annual_turnover":49999999}',
      '{"amount":"0","tax_amount":0,"total_ttc":100000,"rate":0,"note":"NON_ASSUJETTI"}'
    ),
    (
      'TVA Cameroun — seuil d’assujettissement exact',
      '{"country_code":"CM","amount_ht":100000,"annual_turnover":50000000}',
      '{"amount":"19250","tax_amount":19250,"total_ttc":119250,"rate":0.1925}'
    ),
    (
      'TVA Cameroun — opération exonérée',
      '{"country_code":"CM","amount_ht":100000,"annual_turnover":60000000,"exempt":true}',
      '{"amount":"0","tax_amount":0,"total_ttc":100000,"rate":0,"note":"EXONEREE"}'
    ),
    (
      'TVA Cameroun — exportation',
      '{"country_code":"CM","amount_ht":100000,"annual_turnover":60000000,"export":true}',
      '{"amount":"0","tax_amount":0,"total_ttc":100000,"rate":0,"note":"EXPORTATION"}'
    )
  ) AS scenarios(name, inputs, expected)
 WHERE NOT EXISTS (
   SELECT 1
     FROM public.tax_rule_test_cases existing
    WHERE existing.rule_id = '6dceee39-daf0-42ca-b6ad-dd66d0ea8412'
      AND existing.name = scenarios.name
 );

UPDATE public.tax_rule_test_cases
   SET inputs = '{"country_code":"CM","taxable_profit":10000000,"turnover":100000000}'::jsonb,
       expected = '{"amount":"2750000","tax_amount":2750000,"minimum_amount":2200000,"rate":0.275}'::jsonb
 WHERE rule_id = '857f9ee6-9b78-495c-92b1-4a38f9e57d86'
   AND name = 'IS Cameroun — bénéfice 10 000 000 FCFA';

INSERT INTO public.tax_rule_test_cases (rule_id, name, inputs, expected)
SELECT '857f9ee6-9b78-495c-92b1-4a38f9e57d86',
       scenarios.name,
       scenarios.inputs::jsonb,
       scenarios.expected::jsonb
  FROM (VALUES
    (
      '857f9ee6-9b78-495c-92b1-4a38f9e57d86'::uuid,
      'IS Cameroun — minimum de perception',
      '{"country_code":"CM","taxable_profit":1000000,"turnover":100000000}',
      '{"amount":"2200000","tax_amount":2200000,"minimum_amount":2200000,"rate":0.275}'
    ),
    (
      '7fd819a1-7eda-411a-96ea-471698e82585'::uuid,
      'Acompte IS Cameroun — régime simplifié',
      '{"country_code":"CM","monthly_turnover":1000000,"regime":"simplifie"}',
      '{"amount":"55000","acompte":55000,"rate":0.055}'
    )
  ) AS scenarios(rule_id, name, inputs, expected)
 WHERE NOT EXISTS (
   SELECT 1
     FROM public.tax_rule_test_cases existing
    WHERE existing.rule_id = scenarios.rule_id
      AND existing.name = scenarios.name
 );

UPDATE public.tax_rule_test_cases
   SET inputs = '{"country_code":"CM","gross_salary":500000,"sector":"commerce","risk_group":"A"}'::jsonb,
       expected = '{"total_amount":85750,"employee_amount":21000,"employer_amount":64750,"at_rate_used":0.0175,"pf_rate_used":0.07}'::jsonb
 WHERE rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
   AND name = 'CNPS Cameroun — salaire brut 500 000 FCFA';

INSERT INTO public.tax_rule_test_cases (rule_id, name, inputs, expected)
SELECT '21e3825a-d818-4e69-b463-bc257b6d7f43',
       scenarios.name,
       scenarios.inputs::jsonb,
       scenarios.expected::jsonb
  FROM (VALUES
    (
      'CNPS Cameroun — secteur agricole',
      '{"country_code":"CM","gross_salary":60000,"sector":"agriculture","risk_group":"A"}',
      '{"total_amount":9480,"employee_amount":2520,"employer_amount":6960,"at_rate_used":0.0175,"pf_rate_used":0.0565}'
    ),
    (
      'CNPS Cameroun — secteur commerce au SMIG',
      '{"country_code":"CM","gross_salary":60000,"sector":"commerce","risk_group":"A"}',
      '{"total_amount":10290,"employee_amount":2520,"employer_amount":7770,"at_rate_used":0.0175,"pf_rate_used":0.07}'
    ),
    (
      'CNPS Cameroun — plafond pension exact',
      '{"country_code":"CM","gross_salary":750000,"sector":"commerce","risk_group":"A"}',
      '{"total_amount":128625,"employee_amount":31500,"employer_amount":97125,"at_rate_used":0.0175,"pf_rate_used":0.07}'
    ),
    (
      'CNPS Cameroun — salaire supérieur au plafond',
      '{"country_code":"CM","gross_salary":1000000,"sector":"commerce","risk_group":"A"}',
      '{"total_amount":133000,"employee_amount":31500,"employer_amount":101500,"at_rate_used":0.0175,"pf_rate_used":0.07}'
    )
  ) AS scenarios(name, inputs, expected)
 WHERE NOT EXISTS (
   SELECT 1
     FROM public.tax_rule_test_cases existing
    WHERE existing.rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
      AND existing.name = scenarios.name
 );

INSERT INTO public.tax_rule_test_cases
  (rule_id, name, inputs, expected, is_error_test)
SELECT '21e3825a-d818-4e69-b463-bc257b6d7f43',
       'CNPS Cameroun — salaire négatif refusé',
       '{"country_code":"CM","gross_salary":-1}'::jsonb,
       '{"error":"INVALID_SALARY"}'::jsonb,
       true
 WHERE NOT EXISTS (
   SELECT 1
     FROM public.tax_rule_test_cases
    WHERE rule_id = '21e3825a-d818-4e69-b463-bc257b6d7f43'
      AND name = 'CNPS Cameroun — salaire négatif refusé'
 );

COMMIT;
