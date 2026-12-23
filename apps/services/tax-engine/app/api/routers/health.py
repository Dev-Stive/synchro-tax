"""
Rôle : Sonde /health.

À respecter :
  - Réponse: {'status': 'ok'}.
"""

from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
