"""
Rôle : Modèles Pydantic entrée/sortie.

Ressources DB touchées : account_transactions, accounting_entries

À implémenter :
  - class <Name>In(BaseModel)
  - class <Name>Out(BaseModel)

À respecter :
  - Contrats alignés sur OpenAPI partagé avec NestJS.

Migrations d'origine : 0004_accounting, 0017_treasury_ledger
"""

from pydantic import BaseModel


class Input(BaseModel):
    pass


class Output(BaseModel):
    pass
