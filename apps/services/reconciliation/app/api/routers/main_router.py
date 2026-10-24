"""
Rôle : Routes métier.

À implémenter :
  - @router.post('/v1/match')
  - @router.post('/v1/duplicates')

À respecter :
  - Toute route exige la signature HMAC.
"""

from fastapi import APIRouter

router = APIRouter()


@router.post("/v1/match")
def v1_match():
    raise NotImplementedError("/v1/match")


@router.post("/v1/duplicates")
def v1_duplicates():
    raise NotImplementedError("/v1/duplicates")
