'use client';

/**
 * État introuvable du segment authentifié. Réutilise l'écran localisé sous
 * le layout qui fournit le contexte de session et le footer partagé.
 */
import LocaleNotFound from '../not-found';

/** Affiche le fallback commun lorsqu'une ressource authentifiée est absente. */
export default function AuthenticatedAppNotFound() {
  return <LocaleNotFound />;
}
