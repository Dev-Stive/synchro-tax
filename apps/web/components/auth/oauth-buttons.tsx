/**
 * Rôle : **Boutons OAuth login/register — présentation pure**. 3
 * providers (Google, Facebook, Apple) présentés avec des icônes agrandies et
 * de taille visuelle homogène, avec un séparateur « ou continuer avec ».
 *
 * **Composant purement présentationnel** — n'ouvre PAS la popup
 * OAuth, ne gère PAS de state, ne fait AUCUNE mutation. Le caller
 * (via `<OAuthFlow>`) passe une callback `onProviderClick` qui
 * déclenche la navigation browser (`window.location.href = …`).
 *
 * **3 providers — ordre stable** `[google, facebook, apple]` :
 *
 *    1. **Google** — Google Identity Platform (OIDC).
 *    2. **Facebook** — Meta / Facebook Login (OAuth 2.0).
 *    3. **Apple** — Apple Sign In (OIDC).
 *
 * ⚠️ **Icônes compactes et accessibles** — chaque bouton affiche
 *    uniquement l'icône locale du fournisseur. Son nom accessible et
 *    son infobulle utilisent la traduction `providersLong`.
 *
 * ⚠️ **Séparateur transparent** — le libellé est placé sous les boutons,
 *    au-dessus du formulaire. Les lignes latérales ne passent pas sous
 *    le texte, dont le fond reste transparent.
 *
 * ⚠️ **`pendingProvider` — indicateur granular** — pendant qu'un
 *    provider OAuth est en cours, SEUL son bouton affiche un
 *    spinner et se désactive. Les 2 autres restent cliquables
 *    (l'utilisateur peut annuler et essayer un autre provider).
 *    Plus flexible qu'un `isPending` global qui gèlerait tout.
 *
 * ⚠️ **Dernier fournisseur utilisé** — cette information reste dans
 *    l'infobulle, sans ajouter de texte visible au bouton.
 *
 * Dépend de :
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@workspace/ui/components/tooltip` (`Tooltip`)
 *   - `@hugeicons/core-free-icons` (`Loading03Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `next-intl` (`useTranslations`)
 *   - `@workspace/contracts` (`OAuthIdentityResponseProvider`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/oauth-flow.tsx`
 *   - `app/[locale]/(auth)/login/page.tsx` (via OAuthFlow)
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx` (via OAuthFlow)
 *   - `app/[locale]/(auth)/register/page.tsx` (via OAuthFlow)
 *   - `app/[locale]/(auth)/register/[slug]/page.tsx` (via OAuthFlow)
 *
 * Migrations d'origine :
 *   - `0002_identity` (`oauth_identities` — Google, Facebook, Apple)
 */

'use client';

import { useTranslations } from 'next-intl';

import type { OAuthIdentityResponseProvider } from '@workspace/contracts';

import { Loading03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@workspace/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@workspace/ui/components/tooltip';
import { cn } from '@workspace/ui/lib/utils';
import { OAuthProviderIcon, OAUTH_PROVIDER_ORDER } from './provider-icons';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Alias pour `OAuthIdentityResponseProvider` (contrat OpenAPI).
 *
 * ⚠️ **Ensemble strict** — `'google' | 'facebook' | 'apple'`. Un
 *    nouveau provider doit être ajouté côté backend (`OAUTH_PROVIDERS`
 *    dans `auth.dto.ts`) + régénéré via `pnpm contracts:all` pour
 *    apparaître dans ce type.
 */
type OAuthProvider = OAuthIdentityResponseProvider;

/**
 * Props du `<OAuthButtons>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — ce composant est
 *    utilisé dans plusieurs contexts (login, register, link). Chaque
 *    prop doit être auto-documentée pour que le caller sache
 *    exactement quoi passer.
 */
export interface OAuthButtonsProps {
  /**
   * Callback déclenché au clic sur un provider. Reçoit l'identifiant
   * typé `OAuthProvider`.
   *
   * ⚠️ **Responsabilité du caller** — le composant n'ouvre PAS la
   *    navigation OAuth. Le caller passe typiquement :
   *    `(provider) => signIn(provider)` (via `useOAuthSignIn`) qui
   *    fait `window.location.href = oauthApi.authorizeUrl(provider)`.
   *
   * ⚠️ **`undefined` autorisé** — le bouton reste cliquable mais ne
   *    fait rien. Cas utilisé en Storybook / preview.
   */
  onProviderClick?: (provider: OAuthProvider) => void;

  /**
   * Désactive TOUS les boutons indépendamment du `pendingProvider`.
   *
   * ⚠️ **Cas d'usage** — formulaire email/phone en cours de
   *    soumission (évite la fuite vers OAuth pendant une mutation
   *    en cours). `disabled=true` grise les 3 boutons + désactive
   *    `onProviderClick`.
   */
  disabled?: boolean;

  /**
   * Provider actuellement en cours (navigation OAuth déclenchée).
   * SEUL ce bouton affiche un spinner et se désactive.
   *
   * ⚠️ **`undefined` — aucun pending** — les 3 boutons sont actifs
   *    et cliquables.
   *
   * ⚠️ **Priorité sur `disabled`** — si `disabled=true` ET
   *    `pendingProvider` fourni, les 3 sont désactivés ET seul le
   *    pending affiche un spinner.
   */
  pendingProvider?: OAuthProvider;

  /** Provider précédemment utilisé sur cet appareil. */
  lastUsedProvider?: OAuthProvider;

  /**
   * Classe CSS additionnelle sur le conteneur racine (`space-y-4`).
   * Utile pour ajuster le margin-top en fonction du contexte.
   */
  className?: string;

  /**
   * Classe CSS additionnelle sur le libellé du séparateur.
   */
  separatorClassName?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Boutons OAuth — rangée de 3 boutons icon-only + séparateur.
 *
 * @example Login standard
 *   ```tsx
 *   <OAuthButtons onProviderClick={(provider) => signIn(provider)} />
 *   ```
 *
 * @example Avec pending sur Google
 *   ```tsx
 *   <OAuthButtons pendingProvider="google" onProviderClick={handleOAuth} />
 *   ```
 *
 * @example En mode disabled global (form en cours)
 *   ```tsx
 *   <OAuthButtons disabled={login.isPending} onProviderClick={handleOAuth} />
 *   ```
 */
export function OAuthButtons({
  onProviderClick,
  disabled = false,
  pendingProvider,
  lastUsedProvider,
  className,
  separatorClassName,
}: OAuthButtonsProps) {
  const t = useTranslations('auth.oauth');

  return (
    <div className={cn('space-y-4', className)}>
      {/* Providers — boutons icon-only, également compacts sur mobile */}
      <div className="flex items-center justify-center gap-2">
        {OAUTH_PROVIDER_ORDER.map((provider) => {
          const isPending = pendingProvider === provider;
          const isDisabled = disabled || isPending;
          const wasLastUsed = lastUsedProvider === provider;

          return (
            <TooltipProvider key={provider}>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => onProviderClick?.(provider)}
                      disabled={isDisabled}
                      aria-label={t(`providersLong.${provider}`)}
                      aria-busy={isPending}
                      className={cn(
                        'h-14 w-14 rounded-none border border-transparent bg-transparent p-0 shadow-none transition-colors hover:bg-transparent dark:bg-transparent dark:hover:bg-transparent',
                        'focus-visible:ring-ring/20 focus-visible:ring-2',
                      )}
                    >
                      {isPending ? (
                        <HugeiconsIcon
                          icon={Loading03Icon}
                          className="text-muted-foreground size-7 motion-safe:animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <OAuthProviderIcon provider={provider} size={32} />
                      )}
                    </Button>
                  }
                />
                <TooltipContent>
                  {t(`providersLong.${provider}`)}
                  {wasLastUsed && ` · ${t('lastUsed')}`}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        })}
      </div>

      {/* Séparateur — invite à poursuivre avec le formulaire en dessous. */}
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="bg-border h-px flex-1" />
        <span
          className={cn(
            'text-foreground bg-transparent text-[11px] font-semibold uppercase tracking-wider',
            separatorClassName,
          )}
        >
          {t('orContinue')}
        </span>
        <span aria-hidden="true" className="bg-border h-px flex-1" />
      </div>
    </div>
  );
}

OAuthButtons.displayName = 'OAuthButtons';
