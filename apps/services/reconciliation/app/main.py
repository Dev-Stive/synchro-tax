"""
Rôle : Application FastAPI — monte les routeurs, middleware corrélation + signature.

Dépend de :
  - apps/services/reconciliation/app/api/routers/health.py
  - apps/services/reconciliation/app/api/routers/main_router.py
  - apps/services/reconciliation/app/core/config.py

À implémenter :
  - app = FastAPI(...)
  - if __name__ == '__main__': uvicorn.run(...)

À respecter :
  - Refus de démarrage si SERVICE_HMAC_SECRET absent.
"""

from app.api.routers.health import router as health_router
from app.api.routers.main_router import router as service_router
from fastapi import FastAPI

app = FastAPI(title="reconciliation")
app.include_router(health_router, tags=["health"])
app.include_router(service_router)
