"""
Rôle : Modèles Pydantic entrée/sortie.

Ressources DB touchées : invoices, invoice_lines, payment_receipts

À implémenter :
  - class <Name>In(BaseModel)
  - class <Name>Out(BaseModel)

À respecter :
  - Contrats alignés sur OpenAPI partagé avec NestJS.

Migrations d'origine : 0006_invoicing, 0008_payments_links
"""

from pydantic import BaseModel


class Input(BaseModel):
    pass


class Output(BaseModel):
    pass
