"""
Rôle : Modèles Pydantic entrée/sortie.

Ressources DB touchées : tax_rules, tax_rule_test_cases

À implémenter :
  - class <Name>In(BaseModel)
  - class <Name>Out(BaseModel)

À respecter :
  - Contrats alignés sur OpenAPI partagé avec NestJS.

Migrations d'origine : 0005_tax_reference
"""

from pydantic import BaseModel


class Input(BaseModel):
    pass


class Output(BaseModel):
    pass
