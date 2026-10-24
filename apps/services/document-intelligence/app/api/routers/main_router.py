"""
Rôle : Routes métier.

À implémenter :
  - @router.post('/v1/parse-statement')
  - @router.post('/v1/extract-receipt')

À respecter :
  - Toute route exige la signature HMAC.
"""

from fastapi import APIRouter

router = APIRouter()


@router.post("/v1/parse-statement")
def v1_parse_statement():
    raise NotImplementedError("/v1/parse-statement")


@router.post("/v1/extract-receipt")
def v1_extract_receipt():
    raise NotImplementedError("/v1/extract-receipt")
