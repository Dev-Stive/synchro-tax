"""Bounded Decimal-only evaluator for persisted structured tax rule JSON."""

from decimal import ROUND_FLOOR, ROUND_HALF_UP, Decimal, InvalidOperation, localcontext
from typing import Any

from app.schemas.models import TaxCalculatorContext
from fastapi import HTTPException, status

MAX_DEPTH = 16
MAX_STEPS = 256
MAX_ABS_INPUT = Decimal(1000000000000000)
MAX_RESULT = Decimal("9999999999999999.99")
CENT = Decimal("0.01")


class FormulaError(ValueError):
    """A formula or its inputs are invalid or outside the supported DSL."""

    def __init__(self, message: str, code: str = "INVALID_FORMULA") -> None:
        super().__init__(message)
        self.code = code


def _decimal(
    value: Any, label: str, invalid_value_code: str = "INVALID_INPUT_TYPE"
) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (str, int, float, Decimal)):
        raise FormulaError(f"{label} must be a decimal number.", "INVALID_INPUT_TYPE")
    text = str(value)
    if len(text) > 64:
        raise FormulaError(
            f"{label} exceeds the supported precision.", invalid_value_code
        )
    try:
        number = Decimal(text)
    except InvalidOperation as error:
        raise FormulaError(
            f"{label} must be a decimal number.", "INVALID_INPUT_TYPE"
        ) from error
    if not number.is_finite() or abs(number) > MAX_ABS_INPUT:
        raise FormulaError(
            f"{label} is outside the supported magnitude.", invalid_value_code
        )
    exponent = number.as_tuple().exponent
    if (
        len(number.as_tuple().digits) > 28
        or not isinstance(exponent, int)
        or abs(exponent) > 18
    ):
        raise FormulaError(
            f"{label} exceeds the supported precision.", invalid_value_code
        )
    return number


def _format(number: Decimal) -> str:
    return format(number, "f")


def _format_output(value: Decimal | str) -> str:
    return value if isinstance(value, str) else _format(value)


def _format_percentage(rate: Decimal) -> str:
    value = _format(rate * Decimal(100))
    return value.rstrip("0").rstrip(".") if "." in value else value


def _explanation_step(
    step: int | str,
    operation: str,
    description: str,
    value: Decimal | str,
    formula: str,
    calculation: str,
) -> dict[str, str]:
    return {
        "step": str(step),
        "operation": operation,
        "description": description,
        "formula": formula,
        "calculation": calculation,
        "value": _format_output(value),
    }


def parse_expected_amount(value: Any) -> Decimal:
    """Parse and round a persisted test-case expected amount."""
    try:
        return _decimal(value, "Expected amount").quantize(CENT, rounding=ROUND_HALF_UP)
    except InvalidOperation as error:
        raise FormulaError("Expected amount cannot be represented safely.") from error


def parse_expected_metric(value: Any) -> Decimal:
    """Parse a persisted non-currency metric without losing its declared scale."""
    return _decimal(value, "Expected metric")


def _rate_fraction(value: Any, label: str) -> Decimal:
    rate = _decimal(value, label)
    return rate / Decimal(100) if abs(rate) > 1 else rate


def _condition_matches(
    condition: dict[str, Any] | None,
    values: dict[str, Decimal],
    categories: dict[str, str],
) -> bool:
    if condition is None:
        return False
    if set(condition) != {"field", "op", "value"}:
        raise FormulaError("Calculator condition must define field, op, and value.")

    field = condition["field"]
    operation = condition["op"]
    expected = condition["value"]
    if not isinstance(field, str) or not field:
        raise FormulaError("Calculator condition field must be a non-empty string.")
    if field in categories:
        actual: Decimal | str = categories[field]
        if not isinstance(expected, str):
            raise FormulaError("Categorical calculator conditions require text values.")
    elif field in values:
        actual = values[field]
        expected = _decimal(expected, "Calculator condition value")
    else:
        return False

    comparisons = {
        "=": lambda left, right: left == right,
        "==": lambda left, right: left == right,
        "!=": lambda left, right: left != right,
        "<": lambda left, right: left < right,
        "<=": lambda left, right: left <= right,
        ">": lambda left, right: left > right,
        ">=": lambda left, right: left >= right,
    }
    compare = comparisons.get(operation)
    if compare is None:
        raise FormulaError(f"Unsupported calculator condition operator: {operation!r}.")
    try:
        return compare(actual, expected)
    except TypeError as error:
        raise FormulaError(
            "Calculator condition compares incompatible values."
        ) from error


def _render_formula_expression(node: Any) -> str:
    if not isinstance(node, dict):
        return _format(_decimal(node, "Formula value"))
    if "type" in node:
        rule_type = node.get("type")
        base_key = node.get("base", "gross_salary")
        if rule_type == "percentage":
            period = node.get("period", "monthly")
            ceiling_key = "ceiling_annual" if period == "annual" else "ceiling_monthly"
            base_expression = (
                f"min({base_key}, {ceiling_key})"
                if ceiling_key in node
                else str(base_key)
            )
            return f"{base_expression} × total_rate"
        if rule_type == "progressive":
            return f"progressive_scale({base_key})"
        if rule_type in {"rate_on_base", "rate"}:
            rate_key = "rate_percent" if rule_type == "rate_on_base" else "rate"
            return f"{base_key} × {rate_key} ÷ 100"
        return "formula_result"
    operation = node.get("op")
    if operation == "input":
        return str(node.get("name", "input"))
    if operation == "constant":
        return _format(_decimal(node.get("value"), "Formula constant"))
    if operation == "round":
        places = node.get("places", 2)
        return f"round({_render_formula_expression(node.get('value'))}, {places})"
    if operation in {"add", "subtract", "multiply", "divide"}:
        symbol = {
            "add": " + ",
            "subtract": " − ",
            "multiply": " × ",
            "divide": " ÷ ",
        }[operation]
        args = node.get("args")
        expressions = (
            [_render_formula_expression(arg) for arg in args]
            if isinstance(args, list)
            else [
                _render_formula_expression(node.get("left")),
                _render_formula_expression(node.get("right")),
            ]
        )
        return f"({symbol.join(expressions)})"
    if operation in {"min", "max"}:
        args = node.get("args")
        expressions = (
            [_render_formula_expression(arg) for arg in args]
            if isinstance(args, list)
            else [
                _render_formula_expression(node.get("left")),
                _render_formula_expression(node.get("right")),
            ]
        )
        return f"{operation}({', '.join(expressions)})"
    return str(operation or "formula")


def _formula_rate(formula: dict[str, Any]) -> Decimal:
    formula_type = formula.get("type")
    if formula_type == "percentage" and "total_rate" in formula:
        rate = _rate_fraction(formula["total_rate"], "Total rate")
    elif formula_type == "rate_on_base" and "rate_percent" in formula:
        rate = _rate_fraction(formula["rate_percent"], "Formula rate")
    elif formula_type == "rate" and "rate" in formula:
        rate = _rate_fraction(formula["rate"], "Formula rate")
    else:
        raise FormulaError("Calculator requires a percentage or rate formula.")
    if rate < 0:
        raise FormulaError("Calculator rates cannot be negative.")
    return rate


def _calculator_standard_rate(calculator: TaxCalculatorContext) -> Decimal:
    if calculator.standard_rate is None:
        raise FormulaError("Calculator requires a standard rate.")
    rate = _rate_fraction(calculator.standard_rate, "Standard rate")
    if rate < 0:
        raise FormulaError("Calculator rates cannot be negative.")
    return rate


def _evaluate_calculator(
    calculator: TaxCalculatorContext | None,
    formula: dict[str, Any],
    values: dict[str, Decimal],
    categories: dict[str, str],
    flags: dict[str, bool],
) -> tuple[Decimal, dict[str, Decimal | str], list[dict[str, str]]] | None:
    if calculator is None:
        return None

    code = calculator.code
    if code == "percentage_with_regime":
        base_key = formula.get("base", "monthly_turnover")
        if not isinstance(base_key, str) or base_key not in values:
            raise FormulaError(
                f"Required input {base_key!r} is missing.", "MISSING_INPUT"
            )
        base = values[base_key]
        if base < 0:
            raise FormulaError("Tax base cannot be negative.", "INVALID_TAXABLE_INCOME")
        regular_rate = _calculator_standard_rate(calculator)
        selected_rate = (
            _rate_fraction(calculator.reduced_rate, "Reduced rate")
            if calculator.reduced_rate is not None
            and _condition_matches(
                calculator.reduced_rate_condition, values, categories
            )
            else regular_rate
        )
        result = base * selected_rate
        amount = result.quantize(CENT, rounding=ROUND_HALF_UP)
        outputs: dict[str, Decimal | str] = {
            "acompte": amount,
            "rate": selected_rate,
        }
        steps = [
            _explanation_step(
                1,
                "percentage_with_regime",
                "Apply the selected regime rate to the tax base.",
                amount,
                f"{base_key} × selected_rate",
                f"{_format(base)} × {_format_percentage(selected_rate)}% = {_format(amount)}",
            )
        ]
        return amount, outputs, steps

    if code == "corporate_tax":
        base_key = formula.get("base", "taxable_profit")
        if not isinstance(base_key, str) or base_key not in values:
            raise FormulaError(
                f"Required input {base_key!r} is missing.", "MISSING_INPUT"
            )
        taxable_profit = values[base_key]
        if taxable_profit < 0:
            raise FormulaError(
                "Taxable profit cannot be negative.", "INVALID_TAXABLE_PROFIT"
            )
        regular_rate = _calculator_standard_rate(calculator)
        rate = (
            _rate_fraction(calculator.reduced_rate, "Reduced rate")
            if calculator.reduced_rate is not None
            and _condition_matches(
                calculator.reduced_rate_condition, values, categories
            )
            else regular_rate
        )
        tax_amount = taxable_profit * rate
        minimum_amount = (
            _decimal(calculator.minimum_amount, "Minimum tax amount")
            if calculator.minimum_amount is not None
            else Decimal(0)
        )
        if calculator.minimum_rate is not None and calculator.minimum_base is not None:
            minimum_base = values.get(calculator.minimum_base)
            if minimum_base is None:
                raise FormulaError(
                    f"Required input {calculator.minimum_base!r} is missing.",
                    "MISSING_INPUT",
                )
            if minimum_base < 0:
                raise FormulaError(
                    "Minimum-tax base cannot be negative.", "INVALID_TAXABLE_INCOME"
                )
            minimum_amount = max(
                minimum_amount,
                minimum_base
                * _rate_fraction(calculator.minimum_rate, "Minimum tax rate"),
            )
        result = max(tax_amount, minimum_amount)
        amount = result.quantize(CENT, rounding=ROUND_HALF_UP)
        outputs = {
            "tax_amount": amount,
            "minimum_amount": minimum_amount.quantize(CENT, rounding=ROUND_HALF_UP),
            "rate": rate,
        }
        tax_amount = tax_amount.quantize(CENT, rounding=ROUND_HALF_UP)
        minimum_amount = minimum_amount.quantize(CENT, rounding=ROUND_HALF_UP)
        steps = [
            _explanation_step(
                1,
                "corporate_tax",
                "Calculate tax on taxable profit using the selected rate.",
                tax_amount,
                f"{base_key} × selected_rate",
                f"{_format(taxable_profit)} × {_format_percentage(rate)}% = {_format(tax_amount)}",
            ),
        ]
        if calculator.minimum_rate is not None and calculator.minimum_base is not None:
            minimum_base = values[calculator.minimum_base]
            minimum_rate = _rate_fraction(calculator.minimum_rate, "Minimum tax rate")
            configured_minimum = (
                _decimal(calculator.minimum_amount, "Minimum tax amount")
                if calculator.minimum_amount is not None
                else Decimal(0)
            )
            minimum_formula = (
                "max(configured_minimum_amount, minimum_base × minimum_rate)"
            )
            minimum_calculation = (
                f"max({_format(configured_minimum)}, "
                f"{_format(minimum_base)} × {_format_percentage(minimum_rate)}%) "
                f"= {_format(minimum_amount)}"
            )
        else:
            minimum_formula = "configured_minimum_amount"
            minimum_calculation = (
                f"{_format(minimum_amount)} = {_format(minimum_amount)}"
            )
        steps.extend(
            [
                _explanation_step(
                    2,
                    "minimum_tax",
                    "Calculate the applicable minimum tax.",
                    minimum_amount,
                    minimum_formula,
                    minimum_calculation,
                ),
                _explanation_step(
                    3,
                    "tax_due",
                    "Select the greater of calculated tax and minimum tax.",
                    amount,
                    "max(tax_amount, minimum_amount)",
                    f"max({_format(tax_amount)}, {_format(minimum_amount)}) = {_format(amount)}",
                ),
            ]
        )
        return amount, outputs, steps

    if code == "vat_standard":
        base_key = formula.get("base", "amount_ht")
        if not isinstance(base_key, str) or base_key not in values:
            raise FormulaError(
                f"Required input {base_key!r} is missing.", "MISSING_INPUT"
            )
        base = values[base_key]
        if base < 0:
            raise FormulaError("VAT base cannot be negative.", "INVALID_AMOUNT")
        rules = calculator.exemption_rules or {}
        if set(rules) - {
            "exemptInput",
            "exportInput",
            "annualTurnoverInput",
            "annualTurnoverThreshold",
        }:
            raise FormulaError(
                "VAT exemption configuration contains unsupported fields."
            )

        note: str | None = None
        exempt_key = rules.get("exemptInput", "exempt")
        export_key = rules.get("exportInput", "export")
        if flags.get(exempt_key, False):
            note = "EXONEREE"
        elif flags.get(export_key, False):
            note = "EXPORTATION"
        else:
            threshold = rules.get("annualTurnoverThreshold")
            if threshold is not None:
                turnover_key = rules.get("annualTurnoverInput", "annual_turnover")
                turnover = values.get(turnover_key)
                if turnover is not None and turnover < 0:
                    raise FormulaError(
                        "Annual turnover cannot be negative.", "INVALID_TAXABLE_INCOME"
                    )
                if turnover is not None and turnover < _decimal(
                    threshold, "VAT turnover threshold"
                ):
                    note = "NON_ASSUJETTI"

        rate = Decimal(0) if note is not None else _formula_rate(formula)
        tax_amount = (base * rate).quantize(CENT, rounding=ROUND_HALF_UP)
        total_ttc = (base + tax_amount).quantize(CENT, rounding=ROUND_HALF_UP)
        outputs = {
            "tax_amount": tax_amount,
            "total_ttc": total_ttc,
            "rate": rate,
        }
        if note is not None:
            outputs["note"] = note
        selected_rate = rate
        steps = [
            _explanation_step(
                1,
                "vat_standard",
                "Calculate VAT using the applicable rate after exemption checks.",
                tax_amount,
                f"{base_key} × selected_rate",
                f"{_format(base)} × {_format_percentage(selected_rate)}% = {_format(tax_amount)}",
            ),
            _explanation_step(
                2,
                "vat_total",
                "Add VAT to the pre-tax amount.",
                total_ttc,
                f"{base_key} + tax_amount",
                f"{_format(base)} + {_format(tax_amount)} = {_format(total_ttc)}",
            ),
        ]
        return tax_amount, outputs, steps

    if code == "social_contribution" and formula.get("type") == "composite_social":
        salary = values.get("gross_salary")
        if salary is None:
            raise FormulaError(
                "Required input 'gross_salary' is missing.", "MISSING_INPUT"
            )
        if salary < 0:
            raise FormulaError("Gross salary cannot be negative.", "INVALID_SALARY")
        ceiling = _decimal(
            formula.get("ceiling_monthly"), "Monthly contribution ceiling"
        )
        if ceiling <= 0:
            raise FormulaError("Monthly contribution ceiling must be positive.")
        capped_base = min(salary, ceiling)

        sectors = calculator.sector_risk_groups
        sector = categories.get("sector")
        requested_group = categories.get("risk_group")
        if sector is not None:
            sector_data = sectors.get(sector)
            if sector_data is None:
                raise FormulaError(f"Unknown CNPS sector {sector!r}.", "UNKNOWN_SECTOR")
            risk_group = sector_data.get("riskGroup")
            at_rate_value = sector_data.get("atRate")
            if requested_group is not None and requested_group != risk_group:
                raise FormulaError(
                    "The supplied risk group does not match the CNPS sector.",
                    "INVALID_RISK_GROUP",
                )
        else:
            risk_group = requested_group or "A"
            sector_data = next(
                (
                    value
                    for value in sectors.values()
                    if value.get("riskGroup") == risk_group
                ),
                None,
            )
            if sector_data is None:
                raise FormulaError(
                    f"Unknown CNPS risk group {risk_group!r}.", "INVALID_RISK_GROUP"
                )
            at_rate_value = sector_data.get("atRate")

        if risk_group not in {"A", "B", "C"}:
            raise FormulaError(
                f"Unknown CNPS risk group {risk_group!r}.", "INVALID_RISK_GROUP"
            )
        at_rate = _rate_fraction(at_rate_value, "Work-accident rate")
        regime = categories.get("regime")
        if regime is None:
            regime = (
                "agricole"
                if sector == "agriculture"
                else "enseignement_prive"
                if sector == "enseignement_prive"
                else "general"
            )
        pf_rates = formula.get("pf_rates")
        if not isinstance(pf_rates, dict) or regime not in pf_rates:
            raise FormulaError(f"Unknown CNPS contribution regime {regime!r}.")
        pf_rate = _rate_fraction(pf_rates[regime], "Family-benefit rate")
        employee_rate = _rate_fraction(
            formula.get("pension_employee_rate"), "Employee pension rate"
        )
        employer_rate = _rate_fraction(
            formula.get("pension_employer_rate"), "Employer pension rate"
        )
        employee_amount = (capped_base * employee_rate).quantize(
            CENT, rounding=ROUND_HALF_UP
        )
        employer_pension = (capped_base * employer_rate).quantize(
            CENT, rounding=ROUND_HALF_UP
        )
        employer_pf = (capped_base * pf_rate).quantize(CENT, rounding=ROUND_HALF_UP)
        employer_at = (salary * at_rate).quantize(CENT, rounding=ROUND_HALF_UP)
        employer_amount = employer_pension + employer_pf + employer_at
        total_amount = employee_amount + employer_amount
        outputs = {
            "total_amount": total_amount,
            "employee_amount": employee_amount,
            "employer_amount": employer_amount,
            "at_rate_used": at_rate,
            "pf_rate_used": pf_rate,
            "rate": total_amount / salary if salary else Decimal(0),
        }
        capped_salary = "min(gross_salary, ceiling_monthly)"
        capped_calculation = f"min({_format(salary)}, {_format(ceiling)})"
        steps = [
            _explanation_step(
                1,
                "employee_pension",
                "Apply the employee pension rate to the capped salary base.",
                employee_amount,
                f"{capped_salary} × pension_employee_rate",
                f"{capped_calculation} × {_format_percentage(employee_rate)}% = {_format(employee_amount)}",
            ),
            _explanation_step(
                2,
                "employer_pension",
                "Apply the employer pension rate to the capped salary base.",
                employer_pension,
                f"{capped_salary} × pension_employer_rate",
                f"{capped_calculation} × {_format_percentage(employer_rate)}% = {_format(employer_pension)}",
            ),
            _explanation_step(
                3,
                "family_benefits",
                "Apply the selected family-benefit rate to the capped salary base.",
                employer_pf,
                f"{capped_salary} × family_benefit_rate",
                f"{capped_calculation} × {_format_percentage(pf_rate)}% = {_format(employer_pf)}",
            ),
            _explanation_step(
                4,
                "work_accidents",
                "Apply the sector work-accident rate to the full salary.",
                employer_at,
                "gross_salary × at_rate",
                f"{_format(salary)} × {_format_percentage(at_rate)}% = {_format(employer_at)}",
            ),
            _explanation_step(
                5,
                "employer_amount",
                "Sum employer pension, family benefits, and work-accident contributions.",
                employer_amount,
                "employer_pension + family_benefits + work_accidents",
                f"{_format(employer_pension)} + {_format(employer_pf)} + "
                f"{_format(employer_at)} = {_format(employer_amount)}",
            ),
            _explanation_step(
                6,
                "total_amount",
                "Sum employee and employer contributions.",
                total_amount,
                "employee_amount + employer_amount",
                f"{_format(employee_amount)} + {_format(employer_amount)} = {_format(total_amount)}",
            ),
        ]
        return total_amount, outputs, steps

    return None


def evaluate_formula(
    formula: dict[str, Any],
    inputs: dict[str, Any],
    calculator: TaxCalculatorContext | None = None,
) -> tuple[Decimal, dict[str, Decimal | str], list[dict[str, str]]]:
    """Evaluate the supported rule types or arithmetic expression tree."""
    if not isinstance(formula, dict) or not formula:
        raise FormulaError("Formula must be a non-empty JSON object.")
    if not isinstance(inputs, dict):
        raise FormulaError("Inputs must be a JSON object.")
    if len(inputs) > MAX_STEPS or any(
        not isinstance(key, str) or not key or len(key) > 128 for key in inputs
    ):
        raise FormulaError("Inputs exceed the supported number or length of fields.")
    values: dict[str, Decimal] = {}
    categories: dict[str, str] = {}
    flags: dict[str, bool] = {}
    input_error_codes = {
        "taxable_income": "INVALID_TAXABLE_INCOME",
        "taxable_profit": "INVALID_TAXABLE_PROFIT",
        "gross_salary": "INVALID_SALARY",
        "amount_ht": "INVALID_AMOUNT",
        "annual_turnover": "INVALID_TAXABLE_INCOME",
    }
    for key, value in inputs.items():
        if key == "country_code":
            if (
                not isinstance(value, str)
                or len(value) != 2
                or not value.isalpha()
                or not value.isascii()
            ):
                raise FormulaError(
                    "Input 'country_code' must be an ISO alpha-2 code.",
                    "INVALID_COUNTRY_CODE",
                )
            continue
        if key in {"sector", "risk_group", "regime"}:
            if not isinstance(value, str) or not value:
                raise FormulaError(
                    f"Input {key!r} must be a non-empty string.",
                    "INVALID_INPUT_TYPE",
                )
            categories[key] = value
            continue
        if key in {"exempt", "export"}:
            if not isinstance(value, bool):
                raise FormulaError(
                    f"Input {key!r} must be a boolean.", "INVALID_INPUT_TYPE"
                )
            flags[key] = value
            continue
        parsed_value = _decimal(
            value,
            f"Input {key!r}",
            input_error_codes.get(key, "INVALID_INPUT_TYPE"),
        )
        if key in {"monthly_turnover", "annual_turnover"} and parsed_value < 0:
            raise FormulaError(f"Input {key!r} cannot be negative.", "INVALID_TURNOVER")
        values[key] = parsed_value
    original_values = values.copy()
    steps: list[dict[str, str]] = []
    if (
        calculator is not None
        and calculator.code in {"progressive_standard", "progressive_with_fixed"}
        and calculator.country_code == "CM"
        and calculator.config.get("rounding_rule") == "floor_to_thousand"
    ):
        base_key = formula.get("base", "taxable_income")
        if not isinstance(base_key, str) or base_key not in values:
            raise FormulaError(
                f"Required input {base_key!r} is missing.", "MISSING_INPUT"
            )
        base = values[base_key]
        if base < 0:
            raise FormulaError(
                "Taxable income cannot be negative.", "INVALID_TAXABLE_INCOME"
            )
        step = _decimal(
            calculator.config.get("round_input_to", 1000), "Input rounding step"
        )
        if step <= 0:
            raise FormulaError("Input rounding step must be positive.")
        rounded_base = (base / step).to_integral_value(rounding=ROUND_FLOOR) * step
        values[base_key] = rounded_base
        steps.append(
            _explanation_step(
                1,
                "input_rounding",
                "Apply the configured input rounding rule.",
                rounded_base,
                f"floor({base_key} ÷ round_input_to) × round_input_to",
                f"floor({_format(base)} ÷ {_format(step)}) × {_format(step)} "
                f"= {_format(rounded_base)}",
            )
        )
    component_amounts: dict[str, Decimal] = {}
    output_metrics: dict[str, Decimal] = {}
    count = 0

    def evaluate(node: Any, depth: int) -> Decimal:
        nonlocal count
        count += 1
        if count > MAX_STEPS:
            raise FormulaError("Formula exceeds the maximum evaluation steps.")
        if depth > MAX_DEPTH:
            raise FormulaError("Formula exceeds the maximum nesting depth.")
        if not isinstance(node, dict):
            return _decimal(node, "Formula value")

        if "type" in node:
            rule_type = node.get("type")
            if rule_type == "percentage":
                allowed = {
                    "type",
                    "base",
                    "total_rate",
                    "employee_rate",
                    "employer_rate",
                    "ceiling_monthly",
                    "ceiling_annual",
                    "period",
                    "currency",
                    "note",
                }
                if set(node) - allowed:
                    raise FormulaError(
                        "Percentage formula contains unsupported fields."
                    )
                base_key = node.get("base", "gross_salary")
                if not isinstance(base_key, str) or not base_key:
                    raise FormulaError(
                        "Percentage formula requires a valid base input."
                    )
                if base_key not in values:
                    raise FormulaError(f"Required input {base_key!r} is missing.")
                period = node.get("period", "monthly")
                if period not in {"monthly", "annual"}:
                    raise FormulaError("Percentage period must be monthly or annual.")

                employee_rate = (
                    _rate_fraction(node["employee_rate"], "Employee rate")
                    if "employee_rate" in node
                    else None
                )
                employer_rate = (
                    _rate_fraction(node["employer_rate"], "Employer rate")
                    if "employer_rate" in node
                    else None
                )
                if "total_rate" in node:
                    total_rate = _rate_fraction(node["total_rate"], "Total rate")
                elif employee_rate is not None and employer_rate is not None:
                    total_rate = employee_rate + employer_rate
                else:
                    raise FormulaError(
                        "Percentage formula requires total_rate or both contribution rates."
                    )
                if (
                    total_rate < 0
                    or (employee_rate is not None and employee_rate < 0)
                    or (employer_rate is not None and employer_rate < 0)
                ):
                    raise FormulaError("Percentage rates cannot be negative.")

                base = values[base_key]
                output_metrics["base"] = base
                output_metrics["rate"] = total_rate
                if base_key == "amount_ht":
                    output_metrics["total_ttc_base"] = base
                ceiling_key = (
                    "ceiling_annual" if period == "annual" else "ceiling_monthly"
                )
                ceiling = node.get(ceiling_key)
                if ceiling is not None:
                    maximum_base = _decimal(ceiling, "Percentage ceiling")
                    if maximum_base < 0:
                        raise FormulaError("Percentage ceiling cannot be negative.")
                    base = min(base, maximum_base)
                    base_expression = f"min({base_key}, {ceiling_key})"
                    base_calculation = (
                        f"min({_format(values[base_key])}, {_format(maximum_base)})"
                    )
                else:
                    base_expression = base_key
                    base_calculation = _format(base)

                with localcontext() as context:
                    context.prec = 40
                    result = base * total_rate
                    for key, rate in (
                        ("employee_amount", employee_rate),
                        ("employer_amount", employer_rate),
                    ):
                        if rate is None:
                            continue
                        component = (base * rate).quantize(CENT, rounding=ROUND_HALF_UP)
                        if not component.is_finite() or component > MAX_RESULT:
                            raise FormulaError(
                                f"{key} exceeds the supported magnitude."
                            )
                        component_amounts[key] = component
                        steps.append(
                            _explanation_step(
                                len(steps) + 1,
                                key,
                                "Apply the contribution rate to the calculation base.",
                                component,
                                f"{base_expression} × {key.replace('_amount', '_rate')}",
                                f"{base_calculation} × {_format_percentage(rate)}% = "
                                f"{_format(component)}",
                            )
                        )
                steps.append(
                    _explanation_step(
                        len(steps) + 1,
                        "percentage",
                        "Apply the total contribution rate to the calculation base.",
                        result,
                        f"{base_expression} × total_rate",
                        f"{base_calculation} × {_format_percentage(total_rate)}% = "
                        f"{_format(result)}",
                    )
                )
                return result
            if rule_type == "progressive":
                allowed = {"type", "base", "currency", "period", "brackets"}
                if set(node) - allowed:
                    raise FormulaError(
                        "Progressive formula contains unsupported fields."
                    )
                base_key = node.get("base", "taxable_income")
                if not isinstance(base_key, str) or not base_key:
                    raise FormulaError(
                        "Progressive formula requires a valid base input."
                    )
                if base_key not in values:
                    raise FormulaError(f"Required input {base_key!r} is missing.")
                period = node.get("period", "annual")
                if period not in {"monthly", "annual"}:
                    raise FormulaError("Progressive period must be monthly or annual.")
                brackets = node.get("brackets")
                if not isinstance(brackets, list) or not brackets:
                    raise FormulaError(
                        "Progressive formula requires a non-empty bracket list."
                    )
                if len(steps) + len(brackets) + 2 > MAX_STEPS:
                    raise FormulaError(
                        "Progressive formula exceeds the maximum explanation steps."
                    )

                base = values[base_key]
                if base < 0:
                    raise FormulaError(
                        "Progressive base cannot be negative.",
                        "INVALID_TAXABLE_INCOME",
                    )
                output_metrics["base"] = original_values.get(base_key, base)
                progressive_total = Decimal(0)
                expected_lower = Decimal(0)
                bracket_amounts: list[Decimal] = []

                for index, bracket in enumerate(brackets):
                    if not isinstance(bracket, dict) or set(bracket) - {
                        "from",
                        "to",
                        "rate",
                        "fixed",
                    }:
                        raise FormulaError(
                            "Progressive bracket contains unsupported fields."
                        )
                    if "from" not in bracket or "to" not in bracket:
                        raise FormulaError(
                            "Progressive bracket requires 'from' and 'to'."
                        )
                    has_rate = "rate" in bracket
                    has_fixed = "fixed" in bracket
                    if has_rate == has_fixed:
                        raise FormulaError(
                            "Progressive bracket requires exactly one of 'rate' or 'fixed'."
                        )

                    lower = _decimal(bracket["from"], "Progressive bracket lower bound")
                    upper = (
                        None
                        if bracket["to"] is None
                        else _decimal(bracket["to"], "Progressive bracket upper bound")
                    )
                    if lower != expected_lower or lower < 0:
                        raise FormulaError(
                            "Progressive brackets must be ordered, contiguous, and start at zero."
                        )
                    if upper is not None and upper <= lower:
                        raise FormulaError(
                            "Progressive bracket upper bounds must exceed lower bounds."
                        )
                    if (index == len(brackets) - 1) != (upper is None):
                        raise FormulaError(
                            "Only the final progressive bracket may have an unbounded upper limit."
                        )

                    taxable_slice = max(
                        Decimal(0),
                        min(base, upper) - lower if upper is not None else base - lower,
                    )
                    bracket_amount = Decimal(0)
                    bracket_rate: Decimal | None = None
                    if taxable_slice > 0:
                        if has_rate:
                            bracket_rate = _rate_fraction(
                                bracket["rate"], "Progressive rate"
                            )
                            if bracket_rate < 0:
                                raise FormulaError(
                                    "Progressive rates cannot be negative."
                                )
                            bracket_amount = taxable_slice * bracket_rate
                        else:
                            bracket_amount = _decimal(
                                bracket["fixed"], "Progressive fixed amount"
                            )
                            if bracket_amount < 0:
                                raise FormulaError(
                                    "Progressive fixed amounts cannot be negative."
                                )
                        progressive_total += bracket_amount
                        bracket_amounts.append(bracket_amount)
                        if bracket_rate is not None:
                            if upper is None:
                                bracket_formula = (
                                    f"max(0, {base_key} − bracket_lower) × bracket_rate"
                                )
                                bracket_calculation = (
                                    f"max(0, {_format(base)} − {_format(lower)}) × "
                                    f"{_format_percentage(bracket_rate)}% = "
                                    f"{_format(bracket_amount)}"
                                )
                            else:
                                bracket_formula = (
                                    f"max(0, min({base_key}, bracket_upper) − "
                                    "bracket_lower) × bracket_rate"
                                )
                                bracket_calculation = (
                                    f"max(0, min({_format(base)}, {_format(upper)}) − "
                                    f"{_format(lower)}) × "
                                    f"{_format_percentage(bracket_rate)}% "
                                    f"= {_format(bracket_amount)}"
                                )
                        else:
                            bracket_formula = "bracket_fixed_amount"
                            bracket_calculation = (
                                f"{_format(bracket_amount)} = {_format(bracket_amount)}"
                            )
                        steps.append(
                            _explanation_step(
                                len(steps) + 1,
                                "progressive_bracket",
                                "Calculate the taxable slice for this bracket.",
                                bracket_amount,
                                bracket_formula,
                                bracket_calculation,
                            )
                        )
                    if upper is not None:
                        expected_lower = upper

                steps.append(
                    _explanation_step(
                        len(steps) + 1,
                        "progressive",
                        "Sum the tax amounts from the applied brackets.",
                        progressive_total,
                        "sum_of_bracket_amounts",
                        f"{' + '.join(_format(value) for value in bracket_amounts) or '0'} "
                        f"= {_format(progressive_total)}",
                    )
                )
                return progressive_total
            if rule_type not in {"rate_on_base", "rate"}:
                raise FormulaError(f"Unsupported tax formula type: {rule_type!r}.")
            rate_key = "rate_percent" if rule_type == "rate_on_base" else "rate"
            if set(node) - {"type", "base", rate_key, "demonstration"}:
                raise FormulaError("Rate formula contains unsupported fields.")
            if "demonstration" in node and not isinstance(node["demonstration"], bool):
                raise FormulaError("Rate formula 'demonstration' must be boolean.")
            base_key = node.get("base")
            if not isinstance(base_key, str) or not base_key:
                raise FormulaError("Rate formula requires a non-empty base input name.")
            if base_key not in values:
                raise FormulaError(f"Required input {base_key!r} is missing.")
            if rate_key not in node:
                raise FormulaError(f"Rate formula requires {rate_key!r}.")
            rate = _decimal(node[rate_key], "Formula rate")
            output_metrics["base"] = values[base_key]
            output_metrics["rate"] = rate / Decimal(100)
            if base_key == "amount_ht":
                output_metrics["total_ttc_base"] = values[base_key]
            with localcontext() as context:
                context.prec = 40
                result = values[base_key] * rate / Decimal(100)
            steps.append(
                _explanation_step(
                    len(steps) + 1,
                    "rate",
                    "Apply the configured percentage rate to the calculation base.",
                    result,
                    f"{base_key} × {rate_key} ÷ 100",
                    f"{_format(values[base_key])} × {_format(rate)} ÷ 100 "
                    f"= {_format(result)}",
                )
            )
            return result

        operation = node.get("op")
        if operation == "input":
            if set(node) != {"op", "name"}:
                raise FormulaError("Input expression requires only 'name'.")
            name = node.get("name")
            if not isinstance(name, str) or name not in values:
                raise FormulaError(f"Required input {name!r} is missing.")
            return values[name]
        if operation == "constant":
            if set(node) != {"op", "value"}:
                raise FormulaError("Constant expression requires only 'value'.")
            if "value" not in node:
                raise FormulaError("Constant expression requires 'value'.")
            return _decimal(node["value"], "Formula constant")

        if operation in {"add", "subtract", "multiply", "divide", "min", "max"}:
            if "args" in node:
                if set(node) != {"op", "args"}:
                    raise FormulaError(
                        f"Operation {operation!r} contains unsupported fields."
                    )
                args = node["args"]
                if not isinstance(args, list) or not args or len(args) > MAX_STEPS:
                    raise FormulaError(f"Operation {operation!r} requires 1..256 args.")
                numbers = [evaluate(arg, depth + 1) for arg in args]
                operand_nodes = args
            else:
                if set(node) != {"op", "left", "right"}:
                    raise FormulaError(
                        f"Operation {operation!r} requires left and right."
                    )
                if "left" not in node or "right" not in node:
                    raise FormulaError(
                        f"Operation {operation!r} requires left and right."
                    )
                numbers = [
                    evaluate(node["left"], depth + 1),
                    evaluate(node["right"], depth + 1),
                ]
                operand_nodes = [node["left"], node["right"]]
            with localcontext() as context:
                context.prec = 40
                if operation == "add":
                    result = sum(numbers, Decimal(0))
                elif operation == "subtract":
                    result = numbers[0]
                    for number in numbers[1:]:
                        result -= number
                elif operation == "multiply":
                    result = Decimal(1)
                    for number in numbers:
                        result *= number
                elif operation == "divide":
                    if len(numbers) != 2:
                        raise FormulaError("Division requires exactly two operands.")
                    if numbers[1] == 0:
                        raise FormulaError("Division by zero is not allowed.")
                    result = numbers[0] / numbers[1]
                elif operation == "min":
                    result = min(numbers)
                else:
                    result = max(numbers)
            formula_operands = [
                _render_formula_expression(operand) for operand in operand_nodes
            ]
            calculation_operands = [_format(number) for number in numbers]
            if operation in {"min", "max"}:
                formula_expression = f"{operation}({', '.join(formula_operands)})"
                calculation_expression = (
                    f"{operation}({', '.join(calculation_operands)})"
                )
            else:
                symbol = {
                    "add": " + ",
                    "subtract": " − ",
                    "multiply": " × ",
                    "divide": " ÷ ",
                }[operation]
                formula_expression = f"({symbol.join(formula_operands)})"
                calculation_expression = f"({symbol.join(calculation_operands)})"
            steps.append(
                _explanation_step(
                    len(steps) + 1,
                    str(operation),
                    f"Apply {operation} to {len(numbers)} operand(s).",
                    result,
                    formula_expression,
                    f"{calculation_expression} = {_format(result)}",
                )
            )
            return result

        if operation == "round":
            if set(node) - {"op", "value", "places"}:
                raise FormulaError("Round expression contains unsupported fields.")
            if "value" not in node:
                raise FormulaError("Round expression requires 'value'.")
            places = node.get("places", 2)
            if (
                isinstance(places, bool)
                or not isinstance(places, int)
                or not 0 <= places <= 6
            ):
                raise FormulaError("Round places must be an integer from 0 to 6.")
            value = evaluate(node["value"], depth + 1)
            quantum = Decimal(1).scaleb(-places)
            result = value.quantize(quantum, rounding=ROUND_HALF_UP)
            steps.append(
                _explanation_step(
                    len(steps) + 1,
                    "round",
                    f"Round to {places} decimal place(s), half up.",
                    result,
                    f"round({_render_formula_expression(node['value'])}, {places})",
                    f"round({_format(value)}, {places}) = {_format(result)}",
                )
            )
            return result

        raise FormulaError(f"Unsupported formula expression: {operation!r}.")

    special_result = _evaluate_calculator(
        calculator, formula, values, categories, flags
    )
    if special_result is not None:
        raw_result, special_outputs, special_steps = special_result
        try:
            result = raw_result.quantize(CENT, rounding=ROUND_HALF_UP)
        except (InvalidOperation, ArithmeticError) as error:
            raise FormulaError(
                "Formula result cannot be represented safely."
            ) from error
        if not result.is_finite() or result < 0 or result > MAX_RESULT:
            raise FormulaError("Formula result exceeds the supported magnitude.")
        special_steps.append(
            _explanation_step(
                len(special_steps) + 1,
                "result",
                "Round the final amount to two decimal places, half up.",
                result,
                "round(formula_result, 2)",
                f"round({_format(raw_result)}, 2) = {_format(result)}",
            )
        )
        return result, special_outputs, special_steps

    try:
        with localcontext() as context:
            context.prec = 40
            raw_result = evaluate(formula, 1)
            result = raw_result.quantize(CENT, rounding=ROUND_HALF_UP)
    except (InvalidOperation, ArithmeticError) as error:
        raise FormulaError("Formula result cannot be represented safely.") from error
    if not result.is_finite() or result < 0 or result > MAX_RESULT:
        raise FormulaError("Formula result exceeds the supported magnitude.")
    steps.append(
        _explanation_step(
            len(steps) + 1,
            "result",
            "Round the final amount to two decimal places, half up.",
            result,
            f"round({_render_formula_expression(formula)}, 2)",
            f"round({_format(raw_result)}, 2) = {_format(result)}",
        )
    )
    amounts: dict[str, Decimal | str] = {}
    formula_type = formula.get("type")
    if formula_type == "percentage":
        base_key = formula.get("base")
        if base_key == "monthly_turnover":
            amounts["acompte"] = result
        elif base_key == "amount_ht":
            amounts["tax_amount"] = result
            total_ttc_base = output_metrics.get("total_ttc_base")
            if total_ttc_base is not None:
                amounts["total_ttc"] = (total_ttc_base + result).quantize(
                    CENT, rounding=ROUND_HALF_UP
                )
        elif base_key in {"taxable_income", "taxable_profit", "annual_result"}:
            amounts["tax_amount"] = result
        else:
            amounts["total_amount"] = result
            amounts.update(component_amounts)
        if "rate" in output_metrics:
            amounts["rate"] = output_metrics["rate"]
    elif formula_type == "progressive":
        amounts["tax_amount"] = result
        output_base = output_metrics.get("base")
        if output_base is not None:
            amounts["effective_rate"] = (
                result / output_base if output_base else Decimal(0)
            )
    elif formula_type in {"rate", "rate_on_base"}:
        if formula.get("base") == "monthly_turnover":
            amounts["acompte"] = result
        else:
            amounts["tax_amount"] = result
            total_ttc_base = output_metrics.get("total_ttc_base")
            if total_ttc_base is not None:
                amounts["total_ttc"] = (total_ttc_base + result).quantize(
                    CENT, rounding=ROUND_HALF_UP
                )
        if "rate" in output_metrics:
            amounts["rate"] = output_metrics["rate"]
    if not amounts:
        amounts["amount"] = result
    return result, amounts, steps


class Service:
    """Service boundary used by the API; no database or persistence access."""

    async def execute(self, payload: Any) -> dict[str, Any]:
        try:
            amount, outputs, explanation = evaluate_formula(
                payload.formula, payload.inputs, payload.calculator
            )
        except FormulaError as error:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=str(error),
            ) from error
        return {
            "amount": _format(amount),
            "outputs": {key: _format_output(value) for key, value in outputs.items()},
            "explanation": explanation,
            "ruleVersion": payload.rule_version,
        }
