"""
Rôle : Logique métier : Match account_transactions ↔ accounting_entries.

Ressources DB touchées : account_transactions, accounting_entries

À implémenter :
  - async def execute(payload) -> dict

À respecter :
  - Aucune connexion DB. Retour de propositions / résultats.

Migrations d'origine : 0004_accounting, 0017_treasury_ledger
"""


class Service:
    async def execute(self, payload):
        raise NotImplementedError
