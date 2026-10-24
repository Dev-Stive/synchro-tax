"""
Rôle : Logique métier : Extrait texte et lignes normalisées (CSV/XLSX/PDF).

Ressources DB touchées : documents, import_batches, import_rows

À implémenter :
  - async def execute(payload) -> dict

À respecter :
  - Aucune connexion DB. Retour de propositions / résultats.

Migrations d'origine : 0004_accounting, 0017_treasury_ledger
"""


class Service:
    async def execute(self, payload):
        raise NotImplementedError
