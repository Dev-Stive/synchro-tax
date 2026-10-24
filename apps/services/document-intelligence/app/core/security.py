"""
Rôle : Vérifie signature HMAC et horodatage.

Dépend de :
  - apps/services/document-intelligence/app/core/config.py

À implémenter :
  - def verify_signature(request, secret) -> None
  - def reject_replay(timestamp, max_skew=300) -> None

À respecter :
  - Refus si signature invalide ou horodatage trop ancien.
"""


class Service:
    async def execute(self, payload):
        raise NotImplementedError
