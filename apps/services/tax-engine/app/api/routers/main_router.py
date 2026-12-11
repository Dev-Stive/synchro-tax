from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from app.core.security import verify_request
from app.schemas.models import (
    CalculateRequest,
    CalculateResponse,
    RuleTestCaseResult,
    RunTestCasesRequest,
    RunTestCasesResponse,
)
from app.services.core_service import calculate
from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

router = APIRouter()


async def _signed_model(
    request: Request,
    model: type[CalculateRequest] | type[RunTestCasesRequest],
) -> CalculateRequest | RunTestCasesRequest:
    raw_body = await verify_request(request)
    try:
        return model.model_validate_json(raw_body)
    except ValidationError as error:
        # FastAPI's normal request validation uses the same 422 response code.
        raise HTTPException(
            status_code=422, detail=error.errors(include_input=False)
        ) from None


@router.post("/v1/calculate", response_model=CalculateResponse)
async def v1_calculate(request: Request) -> CalculateResponse:
    payload = await _signed_model(request, CalculateRequest)
    return calculate(payload)


@router.post("/v1/run-test-cases", response_model=RunTestCasesResponse)
async def v1_run_test_cases(request: Request) -> RunTestCasesResponse:
    payload = await _signed_model(request, RunTestCasesRequest)
    results: list[RuleTestCaseResult] = []
    for case in payload.test_cases:
        try:
            result = calculate(
                CalculateRequest(
                    rule=payload.rule,
                    inputs=case.inputs,
                    rule_version=payload.rule_version,
                )
            )
        except HTTPException:
            results.append(
                RuleTestCaseResult(
                    name=case.name,
                    passed=False,
                    expected_amount=str(case.expected.get("result_amount", "")),
                )
            )
            continue

        expected = case.expected.get("result_amount")
        try:
            expected_amount = (
                format(
                    Decimal(str(expected)).quantize(
                        Decimal("0.01"), rounding=ROUND_HALF_UP
                    ),
                    "f",
                )
                if expected is not None
                else None
            )
        except (InvalidOperation, ValueError):
            expected_amount = None
        passed = expected_amount is not None and result.result_amount == expected_amount
        results.append(
            RuleTestCaseResult(
                name=case.name,
                passed=passed,
                expected_amount=expected_amount,
                actual_amount=result.result_amount,
            )
        )

    passed_count = sum(case.passed for case in results)
    return RunTestCasesResponse(
        rule_version=payload.rule_version,
        passed=passed_count == len(results),
        total=len(results),
        passed_count=passed_count,
        results=results,
    )
