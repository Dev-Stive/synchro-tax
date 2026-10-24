"""
Rôle : Logique métier : Factures/devis/reçus multilingues.

Ressources DB touchées : invoices, invoice_lines, payment_receipts

À implémenter :
  - async def execute(payload) -> dict

À respecter :
  - Aucune connexion DB. Retour de propositions / résultats.

Migrations d'origine : 0006_invoicing, 0008_payments_links
"""


class Service:
    async def execute(self, payload):
        raise NotImplementedError
