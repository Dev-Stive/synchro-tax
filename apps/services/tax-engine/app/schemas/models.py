"""Strict inter-service contracts for deterministic tax-rule evaluation."""

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True, strict=True)


class TaxCalculatorContext(StrictModel):
    """Persisted calculator metadata required by the stateless evaluator."""

    code: str
    config: dict[str, Any] = Field(default_factory=dict)
    country_code: str | None = Field(default=None, alias="countryCode")
    standard_rate: Any | None = Field(default=None, alias="standardRate")
    minimum_amount: Any | None = Field(default=None, alias="minimumAmount")
    minimum_rate: Any | None = Field(default=None, alias="minimumRate")
    minimum_base: str | None = Field(default=None, alias="minimumBase")
    at_rate: Any | None = Field(default=None, alias="atRate")
    reduced_rate: Any | None = Field(default=None, alias="reducedRate")
    reduced_rate_condition: dict[str, Any] | None = Field(
        default=None, alias="reducedRateCondition"
    )
    exemption_rules: dict[str, Any] | None = Field(default=None, alias="exemptionRules")
    sector_risk_groups: dict[str, dict[str, Any]] = Field(
        default_factory=dict, alias="sectorRiskGroups"
    )


class CalculateIn(StrictModel):
    formula: dict[str, Any]
    inputs: dict[str, Any]
    rule_version: int = Field(alias="ruleVersion", ge=1)
    calculator: TaxCalculatorContext | None = None


class ExplanationStep(StrictModel):
    """Localized by clients; carries the canonical equation and evaluated values."""

    step: str = Field(description="One-based position in the evaluation sequence.")
    operation: str = Field(description="Stable operation identifier.")
    description: str = Field(
        description="Source-language explanation for compatibility."
    )
    formula: str = Field(description="Canonical symbolic equation.")
    calculation: str = Field(description="Equation with evaluated numeric operands.")
    value: str = Field(description="Computed value for this step.")


class CalculateOut(StrictModel):
    amount: str
    outputs: dict[str, str]
    explanation: list[ExplanationStep]
    rule_version: int = Field(alias="ruleVersion", ge=1)


class TestCaseIn(StrictModel):
    name: str = Field(min_length=1, max_length=120)
    inputs: dict[str, Any]
    expected: dict[str, Any]
    is_error_test: bool = Field(default=False, alias="isErrorTest")


class RunTestCasesIn(StrictModel):
    formula: dict[str, Any]
    calculator: TaxCalculatorContext | None = None
    test_cases: list[TestCaseIn] = Field(
        alias="testCases", min_length=1, max_length=100
    )
    rule_version: int = Field(alias="ruleVersion", ge=1)


class TestCaseResult(StrictModel):
    name: str
    passed: bool
    expected_amount: str | None = Field(default=None, alias="expectedAmount")
    actual_amount: str | None = Field(default=None, alias="actualAmount")
    expected_error: str | None = Field(default=None, alias="expectedError")
    actual_error: str | None = Field(default=None, alias="actualError")
    actual_outputs: dict[str, str] = Field(alias="actualOutputs")
    explanation: list[ExplanationStep]


class RunTestCasesOut(StrictModel):
    rule_version: int = Field(alias="ruleVersion", ge=1)
    total: int = Field(ge=1, le=100)
    passed: int = Field(ge=0, le=100)
    results: list[TestCaseResult]
