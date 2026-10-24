'use client';

/**
 * Rôle : Parcours UI du cas d'usage `convert-amount`.
 *
 * Dépend de :
 *   - apps/web/features/reference/api/api.ts
 *
 * Ressources DB touchées : countries, locales, currencies, exchange_rates, tax_authorities, tax_centres, identifier_schemes
 *
 * À implémenter :
 *   - export function Convert-amountFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry, 0014_multicurrency
 */
import type { ReactNode } from 'react';

export interface ConvertAmountFlowProps {
  children?: ReactNode;
}

/** Composant ConvertAmountFlow — squelette à compléter. */
export function ConvertAmountFlow({ children }: ConvertAmountFlowProps) {
  return <div data-component="convert-amount-flow">{children}</div>;
}
