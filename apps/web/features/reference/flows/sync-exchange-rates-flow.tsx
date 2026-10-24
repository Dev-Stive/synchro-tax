'use client';

/**
 * Rôle : Parcours UI du cas d'usage `sync-exchange-rates`.
 *
 * Dépend de :
 *   - apps/web/features/reference/api/api.ts
 *
 * Ressources DB touchées : countries, locales, currencies, exchange_rates, tax_authorities, tax_centres, identifier_schemes
 *
 * À implémenter :
 *   - export function Sync-exchange-ratesFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry, 0014_multicurrency
 */
import type { ReactNode } from 'react';

export interface SyncExchangeRatesFlowProps {
  children?: ReactNode;
}

/** Composant SyncExchangeRatesFlow — squelette à compléter. */
export function SyncExchangeRatesFlow({ children }: SyncExchangeRatesFlowProps) {
  return <div data-component="sync-exchange-rates-flow">{children}</div>;
}
