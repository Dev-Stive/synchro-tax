"""
Rôle : Routes métier.

À implémenter :
  - @router.post('/v1/calculate')
  - @router.post('/v1/run-test-cases')

À respecter :
  - Toute route exige la signature HMAC.
"""

from fastapi import APIRouter

router = APIRouter()


@router.post("/v1/calculate")
def v1_calculate():
    raise NotImplementedError("/v1/calculate")


@router.post("/v1/run-test-cases")
def v1_run_test_cases():
    raise NotImplementedError("/v1/run-test-cases")
