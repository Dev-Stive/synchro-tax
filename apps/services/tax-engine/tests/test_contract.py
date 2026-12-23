"""Contract tests for formula evaluation, input bounds, and service HMAC."""

import json
import time
from typing import Any

import pytest
from app.core.config import settings
from app.core.security import create_signature
from app.main import app
from fastapi.testclient import TestClient

SECRET = "test-service-hmac-secret-with-at-least-32-bytes"


@pytest.fixture
def api_client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(settings, "service_hmac_secret", SECRET)
    with TestClient(app) as client:
        yield client


def signed_headers(path: str, body: bytes, **extra: str) -> dict[str, str]:
    timestamp = str(int(time.time()))
    return {
        "Content-Type": "application/json",
        "X-Service-Timestamp": timestamp,
        "X-Signature": create_signature(SECRET, timestamp, path, body),
        "Idempotency-Key": "tax-operation-01",
        **extra,
    }


def post_signed(client: TestClient, path: str, payload: dict[str, Any]):
    body = json.dumps(payload, separators=(",", ":")).encode()
    return client.post(path, content=body, headers=signed_headers(path, body))


def test_health_is_public(api_client: TestClient) -> None:
    response = api_client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_startup_rejects_missing_or_short_secret(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for secret in ("", "short", "é" * 15):
        monkeypatch.setattr(settings, "service_hmac_secret", secret)
        with pytest.raises(RuntimeError, match="SERVICE_HMAC_SECRET"), TestClient(app):
            pass


def test_request_body_limit_rejects_oversized_body(api_client: TestClient) -> None:
    response = api_client.post(
        "/v1/calculate",
        content=b" " * (512 * 1024 + 1),
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413


def test_calculate_supports_migration_formula_and_passes_version(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 7,
            "formula": {
                "type": "rate_on_base",
                "base": "validated_income",
                "rate_percent": "2",
                "demonstration": True,
            },
            "inputs": {"country_code": "CM", "validated_income": "1234.56"},
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["ruleVersion"] == 7
    assert result["amount"] == "24.69"
    assert result["outputs"] == {"tax_amount": "24.69", "rate": "0.02"}
    assert "effective_rate" not in result["outputs"]
    assert "total_amount" not in result["outputs"]
    assert "acompte" not in result["outputs"]
    assert [step["operation"] for step in result["explanation"]] == [
        "rate",
        "result",
    ]
    assert result["explanation"][0]["formula"] == (
        "validated_income × rate_percent ÷ 100"
    )
    assert result["explanation"][0]["calculation"] == ("1234.56 × 2 ÷ 100 = 24.6912")
    assert all(
        {"step", "operation", "description", "formula", "calculation", "value"}
        <= step.keys()
        for step in result["explanation"]
    )


def test_decimal_half_up_rounding_is_exact(api_client: TestClient) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {"op": "constant", "value": "1.005"},
            "inputs": {},
        },
    )
    assert response.status_code == 200
    assert response.json()["amount"] == "1.01"
    assert response.json()["outputs"] == {"amount": "1.01"}


def test_arithmetic_explanation_includes_symbolic_and_evaluated_equations(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {
                "op": "add",
                "args": [
                    {"op": "input", "name": "taxable_income"},
                    {"op": "constant", "value": "500"},
                ],
            },
            "inputs": {"taxable_income": "1000"},
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["explanation"][0]["formula"] == "(taxable_income + 500)"
    assert result["explanation"][0]["calculation"] == "(1000 + 500) = 1500"


def test_calculate_returns_contribution_outputs(api_client: TestClient) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "total_rate": 0.162,
                "employee_rate": 0.042,
                "employer_rate": 0.12,
                "ceiling_monthly": 750000,
            },
            "inputs": {"country_code": "CM", "gross_salary": "5000000"},
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["amount"] == "121500.00"
    assert result["outputs"]["total_amount"] == "121500.00"
    assert result["outputs"]["employee_amount"] == "31500.00"
    assert result["outputs"]["employer_amount"] == "90000.00"
    assert result["outputs"]["rate"] == "0.162"
    assert "amount" not in result["outputs"]
    assert "effective_rate" not in result["outputs"]
    assert "tax_amount" not in result["outputs"]
    assert "acompte" not in result["outputs"]


def test_calculate_returns_vat_total_output(api_client: TestClient) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "rate_on_base",
                "base": "amount_ht",
                "rate_percent": "19.25",
            },
            "inputs": {"country_code": "CM", "amount_ht": "100000"},
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["amount"] == "19250.00"
    assert result["outputs"]["total_ttc"] == "119250.00"
    assert list(result["outputs"]) == ["tax_amount", "total_ttc", "rate"]


def test_calculate_returns_acompte_for_monthly_turnover_base(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "rate_on_base",
                "base": "monthly_turnover",
                "rate_percent": "2",
            },
            "inputs": {"country_code": "CM", "monthly_turnover": "10000000"},
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["amount"] == "200000.00"
    assert list(result["outputs"]) == ["acompte", "rate"]


@pytest.mark.parametrize(
    "formula",
    [
        {"type": "statement"},
        {"type": "rate_on_base", "base": "missing", "rate_percent": "2"},
        {"type": "rate", "base": "income", "rate": "fixture"},
        {"op": "execute", "value": "1 + 1"},
    ],
)
def test_unsupported_or_invalid_formula_is_rejected(
    api_client: TestClient, formula: dict[str, Any]
) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {"ruleVersion": 1, "formula": formula, "inputs": {"income": "10"}},
    )
    assert response.status_code == 422


def test_deep_formula_is_rejected(api_client: TestClient) -> None:
    formula: dict[str, Any] = {"op": "constant", "value": "1"}
    for _ in range(17):
        formula = {"op": "round", "value": formula, "places": 2}
    response = post_signed(
        api_client,
        "/v1/calculate",
        {"ruleVersion": 1, "formula": formula, "inputs": {}},
    )
    assert response.status_code == 422


def test_input_magnitude_is_bounded(api_client: TestClient) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {"op": "input", "name": "income"},
            "inputs": {"income": "1000000000000001"},
        },
    )
    assert response.status_code == 422


def test_calculate_rejects_invalid_country_metadata(api_client: TestClient) -> None:
    response = post_signed(
        api_client,
        "/v1/calculate",
        {
            "ruleVersion": 1,
            "formula": {"op": "input", "name": "income"},
            "inputs": {"country_code": "CMM", "income": "10"},
        },
    )
    assert response.status_code == 422


def test_run_test_cases_compares_expected_amounts(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 3,
            "formula": {
                "type": "rate_on_base",
                "base": "validated_income",
                "rate_percent": "2",
            },
            "testCases": [
                {
                    "name": "expected match",
                    "inputs": {"validated_income": "1000"},
                    "expected": {"amount": "20.00"},
                },
                {
                    "name": "expected mismatch",
                    "inputs": {"validated_income": "500"},
                    "expected": {"amount": "9"},
                },
            ],
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["ruleVersion"] == 3
    assert (result["total"], result["passed"]) == (2, 1)
    assert [case["passed"] for case in result["results"]] == [True, False]
    assert [case["actualAmount"] for case in result["results"]] == ["20.00", "10.00"]
    assert result["results"][0]["actualOutputs"] == {
        "tax_amount": "20.00",
        "rate": "0.02",
    }


def test_percentage_contribution_case_compares_total_and_components(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "total_rate": 0.162,
                "employee_rate": 0.042,
                "employer_rate": 0.12,
                "ceiling_monthly": 750000,
                "currency": "XAF",
            },
            "testCases": [
                {
                    "name": "CNPS Cameroun",
                    "inputs": {"country_code": "CM", "gross_salary": 500000},
                    "expected": {
                        "total_amount": 81000,
                        "employee_amount": 21000,
                        "employer_amount": 60000,
                        "amount": "81000",
                        "_primaryAmountKey": "total_amount",
                    },
                },
                {
                    "name": "monthly ceiling applied",
                    "inputs": {"country_code": "CM", "gross_salary": 1000000},
                    "expected": {
                        "total_amount": 121500,
                        "employee_amount": 31500,
                        "employer_amount": 90000,
                        "amount": "121500",
                        "_primaryAmountKey": "total_amount",
                    },
                },
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 2
    assert all(case["passed"] for case in result["results"])
    assert result["results"][0]["expectedAmount"] == "81000.00"
    assert result["results"][0]["actualAmount"] == "81000.00"
    assert result["results"][0]["actualOutputs"] == {
        "total_amount": "81000.00",
        "employee_amount": "21000.00",
        "employer_amount": "60000.00",
        "rate": "0.162",
    }


def test_percentage_contribution_case_fails_on_component_mismatch(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "total_rate": 0.162,
                "employee_rate": 0.042,
                "employer_rate": 0.12,
            },
            "testCases": [
                {
                    "name": "incorrect employer amount",
                    "inputs": {"country_code": "CM", "gross_salary": 500000},
                    "expected": {
                        "total_amount": 81000,
                        "employee_amount": 21000,
                        "employer_amount": 60001,
                        "amount": "81000",
                        "_primaryAmountKey": "total_amount",
                    },
                }
            ],
        },
    )

    assert response.status_code == 200
    assert response.json()["results"][0]["passed"] is False


def test_percentage_formula_compares_tax_rate_and_inclusive_total(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "base": "amount_ht",
                "total_rate": 0.1925,
            },
            "testCases": [
                {
                    "name": "TVA Cameroun",
                    "inputs": {"country_code": "CM", "amount_ht": 100000},
                    "expected": {
                        "amount": "19250",
                        "tax_amount": 19250,
                        "total_ttc": 119250,
                        "rate": 0.1925,
                    },
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 1
    assert result["results"][0]["passed"] is True
    assert result["results"][0]["actualAmount"] == "19250.00"


def test_percentage_formula_compares_advance_payment_output(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "base": "monthly_turnover",
                "total_rate": 0.02,
            },
            "testCases": [
                {
                    "name": "IS advance Cameroon",
                    "inputs": {"country_code": "CM", "monthly_turnover": 10000000},
                    "expected": {
                        "amount": "200000",
                        "acompte": 200000,
                        "rate": 0.02,
                    },
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 1
    assert result["results"][0]["passed"] is True
    assert result["results"][0]["actualAmount"] == "200000.00"


def test_percentage_formula_compares_annual_corporate_tax_output(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "base": "taxable_profit",
                "total_rate": 0.33,
            },
            "testCases": [
                {
                    "name": "IS Cameroon",
                    "inputs": {"country_code": "CM", "taxable_profit": 10000000},
                    "expected": {
                        "amount": "3300000",
                        "tax_amount": 3300000,
                        "rate": 0.33,
                    },
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 1
    assert result["results"][0]["passed"] is True
    assert result["results"][0]["actualAmount"] == "3300000.00"


def test_composite_social_uses_sector_regime_and_uncapped_work_accidents(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "composite_social",
                "pension_employee_rate": 0.042,
                "pension_employer_rate": 0.042,
                "pf_rates": {
                    "general": 0.07,
                    "agricole": 0.0565,
                    "enseignement_prive": 0.037,
                },
                "ceiling_monthly": 750000,
                "at_no_ceiling": True,
            },
            "calculator": {
                "code": "social_contribution",
                "countryCode": "CM",
                "config": {},
                "minimumAmount": None,
                "minimumRate": None,
                "minimumBase": None,
                "atRate": None,
                "reducedRate": None,
                "reducedRateCondition": None,
                "exemptionRules": None,
                "sectorRiskGroups": {
                    "agriculture": {"riskGroup": "A", "atRate": "0.0175"},
                    "commerce": {"riskGroup": "A", "atRate": "0.0175"},
                },
            },
            "testCases": [
                {
                    "name": "CNPS commerce at minimum wage",
                    "isErrorTest": False,
                    "inputs": {
                        "country_code": "CM",
                        "gross_salary": 60000,
                        "sector": "commerce",
                        "risk_group": "A",
                    },
                    "expected": {
                        "amount": "10290.00",
                        "_primaryAmountKey": "total_amount",
                        "total_amount": 10290,
                        "employee_amount": 2520,
                        "employer_amount": 7770,
                        "at_rate_used": 0.0175,
                        "pf_rate_used": 0.07,
                    },
                },
                {
                    "name": "agricultural sector",
                    "inputs": {
                        "gross_salary": 60000,
                        "sector": "agriculture",
                        "risk_group": "A",
                    },
                    "expected": {
                        "amount": "9480",
                        "total_amount": 9480,
                        "employee_amount": 2520,
                        "employer_amount": 6960,
                        "pf_rate_used": 0.0565,
                        "at_rate_used": 0.0175,
                    },
                },
                {
                    "name": "salary above pension ceiling",
                    "inputs": {
                        "gross_salary": 1000000,
                        "sector": "commerce",
                        "risk_group": "A",
                    },
                    "expected": {
                        "amount": "133000",
                        "total_amount": 133000,
                        "employee_amount": 31500,
                        "employer_amount": 101500,
                    },
                },
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 3
    assert result["results"][0]["actualOutputs"] == {
        "total_amount": "10290.00",
        "employee_amount": "2520.00",
        "employer_amount": "7770.00",
        "at_rate_used": "0.0175",
        "pf_rate_used": "0.07",
        "rate": "0.1715",
    }
    assert result["results"][1]["actualOutputs"]["total_amount"] == "9480.00"
    assert result["results"][2]["actualOutputs"]["employer_amount"] == "101500.00"
    cnps_steps = result["results"][0]["explanation"]
    assert cnps_steps[0]["formula"] == (
        "min(gross_salary, ceiling_monthly) × pension_employee_rate"
    )
    assert cnps_steps[0]["calculation"] == ("min(60000, 750000) × 4.2% = 2520.00")
    assert all(
        {"step", "operation", "description", "formula", "calculation", "value"}
        <= step.keys()
        for step in cnps_steps
    )
    assert cnps_steps[4]["calculation"] == ("2520.00 + 4200.00 + 1050.00 = 7770.00")
    assert cnps_steps[5]["calculation"] == "2520.00 + 7770.00 = 10290.00"


def test_progressive_standard_floors_cameroon_income_before_brackets(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "progressive",
                "base": "taxable_income",
                "brackets": [{"from": 0, "to": None, "rate": 0.11}],
            },
            "calculator": {
                "code": "progressive_standard",
                "countryCode": "CM",
                "config": {
                    "round_input_to": 1000,
                    "rounding_rule": "floor_to_thousand",
                },
            },
            "testCases": [
                {
                    "name": "floor before tax scale",
                    "inputs": {"taxable_income": 2000001},
                    "expected": {"amount": "220000", "tax_amount": 220000},
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()["results"][0]
    assert result["passed"] is True
    assert result["explanation"][0]["operation"] == "input_rounding"
    assert result["explanation"][0]["calculation"] == (
        "floor(2000001 ÷ 1000) × 1000 = 2000000"
    )
    assert result["explanation"][1]["operation"] == "progressive_bracket"


def test_corporate_tax_applies_reduced_rate_and_minimum_floor(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "corporate_tax",
                "base": "taxable_profit",
            },
            "calculator": {
                "code": "corporate_tax",
                "countryCode": "CM",
                "config": {},
                "standardRate": "0.33",
                "minimumRate": "0.022",
                "minimumBase": "turnover",
                "reducedRate": "0.275",
                "reducedRateCondition": {
                    "field": "turnover",
                    "op": "<",
                    "value": 3000000000,
                },
            },
            "testCases": [
                {
                    "name": "reduced corporate tax rate",
                    "inputs": {"taxable_profit": 1000000000, "turnover": 1000000000},
                    "expected": {"amount": "275000000", "rate": 0.275},
                },
                {
                    "name": "minimum corporate tax",
                    "inputs": {"taxable_profit": 1000000, "turnover": 100000000},
                    "expected": {
                        "amount": "2200000",
                        "tax_amount": 2200000,
                        "minimum_amount": 2200000,
                    },
                },
                {
                    "name": "standard corporate tax rate",
                    "inputs": {"taxable_profit": 10000000, "turnover": 3000000000},
                    "expected": {
                        "amount": "66000000",
                        "tax_amount": 66000000,
                        "minimum_amount": 66000000,
                        "rate": 0.33,
                    },
                },
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 3
    minimum_tax_steps = result["results"][1]["explanation"]
    assert [step["operation"] for step in minimum_tax_steps] == [
        "corporate_tax",
        "minimum_tax",
        "tax_due",
        "result",
    ]
    assert minimum_tax_steps[1]["calculation"] == (
        "max(0, 100000000 × 2.2%) = 2200000.00"
    )


def test_percentage_with_regime_uses_standard_rate_without_formula_rate(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage_with_regime",
                "base": "monthly_turnover",
                "period": "monthly",
            },
            "calculator": {
                "code": "percentage_with_regime",
                "countryCode": "CM",
                "config": {},
                "standardRate": "0.33",
                "minimumAmount": None,
                "minimumRate": None,
                "minimumBase": None,
                "atRate": None,
                "reducedRate": "0.275",
                "reducedRateCondition": {
                    "field": "turnover",
                    "op": "<",
                    "value": 3000000000,
                },
                "exemptionRules": None,
                "sectorRiskGroups": {},
            },
            "testCases": [
                {
                    "name": "reduced regime rate",
                    "inputs": {
                        "monthly_turnover": 100000000,
                        "turnover": 100000000,
                    },
                    "expected": {"amount": "27500000", "rate": 0.275},
                },
                {
                    "name": "standard regime rate",
                    "inputs": {
                        "monthly_turnover": 3000000000,
                        "turnover": 3000000000,
                    },
                    "expected": {"amount": "990000000", "rate": 0.33},
                },
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 2
    assert result["results"][0]["passed"] is True
    assert result["results"][1]["passed"] is True


def test_vat_threshold_is_configured_and_inclusive_at_the_threshold(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "percentage",
                "base": "amount_ht",
                "total_rate": 0.1925,
            },
            "calculator": {
                "code": "vat_standard",
                "countryCode": "CM",
                "config": {},
                "exemptionRules": {
                    "annualTurnoverInput": "annual_turnover",
                    "annualTurnoverThreshold": "50000000",
                },
            },
            "testCases": [
                {
                    "name": "turnover not provided",
                    "inputs": {"amount_ht": 1000},
                    "expected": {
                        "amount": "192.5",
                        "tax_amount": 192.5,
                        "total_ttc": 1192.5,
                        "rate": 0.1925,
                    },
                },
                {
                    "name": "zero amount without turnover",
                    "inputs": {"amount_ht": 0},
                    "expected": {
                        "amount": "0",
                        "tax_amount": 0,
                        "total_ttc": 0,
                        "rate": 0.1925,
                    },
                },
                {
                    "name": "below the VAT threshold",
                    "inputs": {"amount_ht": 100000, "annual_turnover": 49999999},
                    "expected": {
                        "amount": "0",
                        "tax_amount": 0,
                        "total_ttc": 100000,
                        "rate": 0,
                        "note": "NON_ASSUJETTI",
                    },
                },
                {
                    "name": "at the VAT threshold",
                    "inputs": {"amount_ht": 100000, "annual_turnover": 50000000},
                    "expected": {
                        "amount": "19250",
                        "tax_amount": 19250,
                        "total_ttc": 119250,
                        "rate": 0.1925,
                    },
                },
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 4
    assert all(case["passed"] for case in result["results"])
    assert result["results"][2]["actualOutputs"]["note"] == "NON_ASSUJETTI"
    vat_steps = result["results"][2]["explanation"]
    assert vat_steps[0]["calculation"] == "100000 × 0% = 0.00"
    assert vat_steps[1]["calculation"] == "100000 + 0.00 = 100000.00"


def test_error_test_cases_compare_stable_error_codes(api_client: TestClient) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {"type": "composite_social"},
            "calculator": {
                "code": "social_contribution",
                "countryCode": "CM",
                "config": {},
                "sectorRiskGroups": {
                    "commerce": {"riskGroup": "A", "atRate": "0.0175"}
                },
            },
            "testCases": [
                {
                    "name": "negative salary",
                    "isErrorTest": True,
                    "inputs": {"gross_salary": -1},
                    "expected": {"error": "INVALID_SALARY"},
                },
                {
                    "name": "non-numeric salary",
                    "isErrorTest": True,
                    "inputs": {"gross_salary": "abc"},
                    "expected": {"error": "INVALID_INPUT_TYPE"},
                },
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()["results"][0]
    assert result["passed"] is True
    assert result["expectedError"] == "INVALID_SALARY"
    assert result["actualError"] == "INVALID_SALARY"
    assert result["expectedAmount"] is None

    invalid_type_result = response.json()["results"][1]
    assert invalid_type_result["passed"] is True
    assert invalid_type_result["expectedError"] == "INVALID_INPUT_TYPE"
    assert invalid_type_result["actualError"] == "INVALID_INPUT_TYPE"


def test_negative_monthly_turnover_returns_invalid_turnover(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "rate_on_base",
                "base": "monthly_turnover",
                "rate_percent": "2",
            },
            "calculator": {
                "code": "percentage_with_regime",
                "countryCode": "CM",
                "standardRate": "0.02",
                "config": {},
            },
            "testCases": [
                {
                    "name": "Acompte IS CM — CA négatif",
                    "isErrorTest": True,
                    "inputs": {
                        "country_code": "CM",
                        "monthly_turnover": -5000000,
                    },
                    "expected": {"error": "INVALID_TURNOVER"},
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()["results"][0]
    assert result["passed"] is True
    assert result["expectedError"] == "INVALID_TURNOVER"
    assert result["actualError"] == "INVALID_TURNOVER"
    assert result["actualOutputs"] == {}


@pytest.mark.parametrize(
    ("country_code", "brackets", "expected_amount", "effective_rate"),
    [
        (
            "CM",
            [
                {"from": 0, "to": 2000000, "rate": 0.11},
                {"from": 2000000, "to": 3000000, "rate": 0.165},
                {"from": 3000000, "to": 5000000, "rate": 0.275},
                {"from": 5000000, "to": None, "rate": 0.385},
            ],
            "1320000",
            0.22,
        ),
        (
            "CG",
            [
                {"from": 0, "to": 615000, "fixed": 1200},
                {"from": 615000, "to": 1500000, "rate": 0.10},
                {"from": 1500000, "to": 3500000, "rate": 0.15},
                {"from": 3500000, "to": 5000000, "rate": 0.20},
                {"from": 5000000, "to": None, "rate": 0.30},
            ],
            "989700",
            0.16495,
        ),
        (
            "GA",
            [
                {"from": 0, "to": 1500000, "rate": 0},
                {"from": 1500000, "to": 3000000, "rate": 0.10},
                {"from": 3000000, "to": 6000000, "rate": 0.15},
                {"from": 6000000, "to": 12000000, "rate": 0.20},
                {"from": 12000000, "to": None, "rate": 0.25},
            ],
            "600000",
            0.10,
        ),
        (
            "TD",
            [
                {"from": 0, "to": 800000, "rate": 0},
                {"from": 800000, "to": 2000000, "rate": 0.10},
                {"from": 2000000, "to": 5000000, "rate": 0.20},
                {"from": 5000000, "to": 11200000, "rate": 0.25},
                {"from": 11200000, "to": 23200000, "rate": 0.35},
                {"from": 23200000, "to": None, "rate": 0.40},
            ],
            "970000",
            0.161667,
        ),
        (
            "CF",
            [
                {"from": 0, "to": 378000, "rate": 0},
                {"from": 378000, "to": 1680000, "rate": 0.08},
                {"from": 1680000, "to": 3360000, "rate": 0.15},
                {"from": 3360000, "to": 5040000, "rate": 0.28},
                {"from": 5040000, "to": None, "rate": 0.40},
            ],
            "1210560",
            0.20176,
        ),
        (
            "GQ",
            [
                {"from": 0, "to": 1400000, "rate": 0},
                {"from": 1400000, "to": 5000000, "rate": 0.10},
                {"from": 5000000, "to": 10000000, "rate": 0.15},
                {"from": 10000000, "to": 15000000, "rate": 0.25},
                {"from": 15000000, "to": 20000000, "rate": 0.30},
                {"from": 20000000, "to": None, "rate": 0.35},
            ],
            "510000",
            0.085,
        ),
    ],
)
def test_progressive_formula_compares_amount_and_effective_rate(
    api_client: TestClient,
    country_code: str,
    brackets: list[dict[str, Any]],
    expected_amount: str,
    effective_rate: float,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "progressive",
                "base": "taxable_income",
                "currency": "XAF",
                "period": "annual",
                "brackets": brackets,
            },
            "testCases": [
                {
                    "name": f"IRPP {country_code}",
                    "inputs": {
                        "country_code": country_code,
                        "taxable_income": 6000000,
                    },
                    "expected": {
                        "amount": expected_amount,
                        "tax_amount": int(expected_amount),
                        "effective_rate": effective_rate,
                    },
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 1
    assert result["results"][0]["passed"] is True
    assert result["results"][0]["actualAmount"] == f"{int(expected_amount):.2f}"


def test_progressive_formula_returns_zero_effective_rate_for_zero_income(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "progressive",
                "base": "taxable_income",
                "currency": "XAF",
                "period": "annual",
                "brackets": [{"from": 0, "to": None, "rate": 0.1}],
            },
            "testCases": [
                {
                    "name": "IRPP CM zero income",
                    "inputs": {
                        "country_code": "CM",
                        "taxable_income": 0,
                    },
                    "expected": {
                        "amount": "0",
                        "tax_amount": 0,
                        "effective_rate": 0,
                    },
                }
            ],
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["passed"] == 1
    assert result["results"][0]["passed"] is True
    assert result["results"][0]["actualOutputs"]["effective_rate"] == "0"


def test_run_test_cases_rejects_expected_outputs_it_cannot_produce(
    api_client: TestClient,
) -> None:
    response = post_signed(
        api_client,
        "/v1/run-test-cases",
        {
            "ruleVersion": 1,
            "formula": {
                "type": "rate_on_base",
                "base": "income",
                "rate_percent": "2",
            },
            "testCases": [
                {
                    "name": "unknown metric",
                    "inputs": {"income": 1000},
                    "expected": {"amount": "20", "unknown_metric": 1},
                }
            ],
        },
    )

    assert response.status_code == 422


def test_test_case_count_and_strict_contract_are_enforced(
    api_client: TestClient,
) -> None:
    base = {
        "ruleVersion": 1,
        "formula": {"op": "constant", "value": "1"},
        "testCases": [{"name": "one", "inputs": {}, "expected": {"amount": "1"}}],
        "unexpected": True,
    }
    response = post_signed(api_client, "/v1/run-test-cases", base)
    assert response.status_code == 422
    base.pop("unexpected")
    base["testCases"] = base["testCases"] * 101
    response = post_signed(api_client, "/v1/run-test-cases", base)
    assert response.status_code == 422


def test_hmac_requires_signature_and_valid_idempotency_key(
    api_client: TestClient,
) -> None:
    assert api_client.post("/v1/calculate", json={}).status_code == 401
    payload = {
        "ruleVersion": 1,
        "formula": {"op": "constant", "value": "1"},
        "inputs": {},
    }
    body = json.dumps(payload, separators=(",", ":")).encode()
    headers = signed_headers("/v1/calculate", body, **{"Idempotency-Key": "short"})
    assert (
        api_client.post("/v1/calculate", content=body, headers=headers).status_code
        == 400
    )


def test_hmac_covers_exact_body_and_rejects_expired_timestamp(
    api_client: TestClient,
) -> None:
    path = "/v1/calculate"
    payload = {
        "ruleVersion": 1,
        "formula": {"op": "constant", "value": "1"},
        "inputs": {},
    }
    body = json.dumps(payload, separators=(",", ":")).encode()
    headers = signed_headers(path, body)
    assert (
        api_client.post(
            path, content=json.dumps(payload, indent=2), headers=headers
        ).status_code
        == 401
    )
    expired = str(int(time.time()) - 301)
    stale_headers = {
        "Content-Type": "application/json",
        "X-Service-Timestamp": expired,
        "X-Signature": create_signature(SECRET, expired, path, body),
        "Idempotency-Key": "tax-operation-01",
    }
    assert api_client.post(path, content=body, headers=stale_headers).status_code == 401
