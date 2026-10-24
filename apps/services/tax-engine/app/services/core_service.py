"""
Rôle : Logique métier : Évalue les formules JSON de tax_rules.

Ressources DB touchées : tax_rules, tax_rule_test_cases

À implémenter :
  - async def execute(payload) -> dict

À respecter :
  - Aucune connexion DB. Retour de propositions / résultats.

Migrations d'origine : 0005_tax_reference
"""


class Service:
    async def execute(self, payload):
        raise NotImplementedError
