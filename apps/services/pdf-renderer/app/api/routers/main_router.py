"""
Rôle : Routes métier.

À implémenter :
  - @router.post('/v1/render/invoice')
  - @router.post('/v1/render/receipt')

À respecter :
  - Toute route exige la signature HMAC.
"""

from fastapi import APIRouter

router = APIRouter()


@router.post("/v1/render/invoice")
def v1_render_invoice():
    raise NotImplementedError("/v1/render/invoice")


@router.post("/v1/render/receipt")
def v1_render_receipt():
    raise NotImplementedError("/v1/render/receipt")
