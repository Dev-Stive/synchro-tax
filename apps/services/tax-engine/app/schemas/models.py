from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class Rule(BaseModel):
    model_config = ConfigDict(extra="forbid")
    formula: dict[str, Any]


class CalculateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rule: Rule
    inputs: dict[str, Decimal | str]
    rule_version: int = Field(ge=1)


class ExplanationStep(BaseModel):
    step: str
    value: str


class CalculateResponse(BaseModel):
    result_amount: str
    explanation: list[ExplanationStep]
    rule_version: int


class RuleTestCase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    inputs: dict[str, Decimal | str]
    expected: dict[str, Any]


class RunTestCasesRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rule: Rule
    rule_version: int = Field(ge=1)
    test_cases: list[RuleTestCase] = Field(min_length=1, max_length=500)


class RuleTestCaseResult(BaseModel):
    name: str
    passed: bool
    expected_amount: str | None = None
    actual_amount: str | None = None


class RunTestCasesResponse(BaseModel):
    rule_version: int
    passed: bool
    total: int
    passed_count: int
    results: list[RuleTestCaseResult]
