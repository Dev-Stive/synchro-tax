from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from app.schemas.models import CalculateRequest, CalculateResponse, ExplanationStep
from fastapi import HTTPException

CENT = Decimal("0.01")


def _decimal(value: Decimal | str | float, field: str) -> Decimal:
    try:
        result = Decimal(str(value))
    except (InvalidOperation, ValueError):
        raise HTTPException(
            status_code=422, detail=f"Invalid decimal value for {field}"
        ) from None
    if not result.is_finite():
        raise HTTPException(
            status_code=422, detail=f"Invalid decimal value for {field}"
        )
    return result


def _money(value: Decimal) -> str:
    return format(value.quantize(CENT, rounding=ROUND_HALF_UP), "f")


def calculate(payload: CalculateRequest) -> CalculateResponse:
    formula = payload.rule.formula
    formula_type = formula.get("type")

    if formula_type == "percent_of_base":
        base_key = str(formula.get("base", "base_amount"))
        if base_key not in payload.inputs:
            raise HTTPException(
                status_code=422, detail=f"Missing formula input: {base_key}"
            )
        base = _decimal(payload.inputs[base_key], base_key)
        rate = _decimal(formula.get("rate", ""), "rate")
        if base < 0 or rate < 0 or rate > 1:
            raise HTTPException(
                status_code=422, detail="Formula values are outside the supported range"
            )
        result = (base * rate).quantize(CENT, rounding=ROUND_HALF_UP)
        explanation = [
            ExplanationStep(step=base_key, value=format(base, "f")),
            ExplanationStep(
                step=f"apply_rate({format(rate, 'f')})", value=_money(result)
            ),
        ]
    elif formula_type == "rate_on_base":
        base_key = str(formula.get("base", ""))
        if not base_key or base_key not in payload.inputs:
            raise HTTPException(
                status_code=422, detail="The formula base is missing from inputs"
            )
        base = _decimal(payload.inputs[base_key], base_key)
        rate_percent = _decimal(formula.get("rate_percent", ""), "rate_percent")
        if base < 0 or rate_percent < 0 or rate_percent > 100:
            raise HTTPException(
                status_code=422, detail="Formula values are outside the supported range"
            )
        result = (base * rate_percent / Decimal(100)).quantize(
            CENT, rounding=ROUND_HALF_UP
        )
        explanation = [
            ExplanationStep(step=base_key, value=format(base, "f")),
            ExplanationStep(
                step=f"apply_rate_percent({format(rate_percent, 'f')})",
                value=_money(result),
            ),
        ]
    else:
        raise HTTPException(status_code=422, detail="Unsupported tax formula type")

    return CalculateResponse(
        result_amount=_money(result),
        explanation=explanation,
        rule_version=payload.rule_version,
    )
