/**
 * Rôle : **Flow de demande de reset** — orchestre le
 * `<ForgotPasswordForm>` avec le hook `usePasswordResetRequest`.
 *
 * **Flow — 2 états** :
 *
 *   1. **Formulaire** — l'utilisateur saisit email/phone, soumet.
 *   2. **Confirmation** — après succès (`request.isSuccess`), affiche
 *      un panneau « Code envoyé » avec un bouton « Saisir le code »
 *      qui navigue vers `/password/reset?email=...&phone=...`.
 *
 * **Anti-énumération préservée** — le backend retourne toujours
 * 200 `{ ok: true }` que le compte existe ou non. Le panneau de
 * confirmation affiche « Si un compte correspond… » (jamais « Code
 * envoyé à X » qui sous-entendrait que le compte existe).
 *
 * ⚠️ **État `lastSubmitted`** — nécessaire pour 2 raisons :
 *      - construire l'URL de reset-password (`?email=` ou `?phone=`) ;
 *      - afficher le bon message de confirmation.
 *    `usePasswordResetRequest` n'expose PAS les variables du dernier
 *    appel via `onSuccess` (seulement `data`), donc le flow les
 *    capture en amont.
 *
 * ⚠️ **`request.reset()` au changeContact** — remet l'état
 *    mutation à `idle` et le state `lastSubmitted` à `null` →
 *    retour au formulaire. L'utilisateur peut essayer un autre
 *    contact sans recharger la page.
 *
 * ⚠️ **Navigation `/password/reset?email=...`** — l'URL porte le
 *    contact. La page password/reset est un Server Component qui
 *    lit `searchParams.email` et le passe au flow reset en props.
 *    Pas de state global, pas de sessionStorage — l'email/phone
 *    n'est PAS un secret (l'utilisateur vient de le taper).
 *
 * ⚠️ **Pas de session, pas de cookie** — `usePasswordResetRequest`
 *    n'établit AUCUNE session. Le user reste anonyme tant qu'il
 *    n'a pas terminé le reset + re-login.
 *
 * Dépend de :
 *   - `next/navigation` (`useRouter`, `useSearchParams`)
 *   - `react` (`Suspense`, `useState`, `useCallback`)
 *   - `next-intl` (`useTranslations`)
 *   - `@/components/auth/forgot-password-form`
 *     (`ForgotPasswordForm`)
 *   - `@/features/auth/hooks/auth/use-password-reset`
 *     (`usePasswordResetRequest`)
 *   - `@/lib/api/errors` (`toApiError`, `getErrorMessage`)
 *   - `@workspace/contracts` (`PasswordResetRequest`)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/core-free-icons` (`CheckmarkCircle02Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/password/forgot/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
 */

'use client';

import { Suspense, useCallback, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PasswordResetRequest } from '@workspace/contracts';

import type { FormErrorValue } from '@/components/form/form-error';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { usePasswordResetRequest } from '@/features/auth/hooks/auth/use-password-reset';
import { toApiError } from '@/lib/api/errors';
import { Button } from '@workspace/ui/components/button';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<ForgotPasswordFlow>`.
 *
 * ⚠️ **Aucune prop** — le flow est autonome. Pas d'org context
 *    (le reset password est global à l'utilisateur).
 */
export type ForgotPasswordFlowProps = Record<string, never>;

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow de demande de reset — lecture des paramètres URL, form et panneau
 * de confirmation. Le composant interne qui lit `useSearchParams()` est
 * enveloppé dans `Suspense` pour respecter le rendu de l'App Router.
 *
 * @example
 *   ```tsx
 *   <ForgotPasswordFlow />
 *   ```
 */
export function ForgotPasswordFlow() {
  return (
    <Suspense fallback={<ForgotPasswordFlowSkeleton />}>
      <ForgotPasswordFlowInner />
    </Suspense>
  );
}

function ForgotPasswordFlowSkeleton() {
  const t = useTranslations('auth.forgotPassword');

  return (
    <div className="flex justify-center py-12" role="status" aria-busy="true">
      <p className="text-muted-foreground text-sm">{t('loading')}</p>
    </div>
  );
}

function ForgotPasswordFlowInner() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email') ?? undefined;
  const initialPhoneE164 = searchParams.get('phone') ?? undefined;
  const router = useRouter();
  const t = useTranslations('auth.forgotPassword');

  const [error, setError] = useState<FormErrorValue>(null);
  const [lastSubmitted, setLastSubmitted] = useState<PasswordResetRequest | null>(null);

  const request = usePasswordResetRequest({
    onError: (err) => {
      const apiErr = toApiError(err);
      setError(apiErr);
    },
  });

  const handleSubmit = useCallback(
    (values: PasswordResetRequest) => {
      setError(null);
      setLastSubmitted(values);
      request.mutate(values);
    },
    [request],
  );

  const handleChangeContact = useCallback(() => {
    request.reset();
    setLastSubmitted(null);
    setError(null);
  }, [request]);

  const handleEnterCode = useCallback(() => {
    if (!lastSubmitted) return;
    const params = new URLSearchParams();
    if (lastSubmitted.email) params.set('email', lastSubmitted.email);
    if (lastSubmitted.phoneE164) {
      params.set('phone', lastSubmitted.phoneE164);
    }
    router.push(`/password/reset?${params.toString()}`);
  }, [router, lastSubmitted]);

  // ══════════════════════════════════════════════════════════════════════════
  // ÉTAT 2 — CONFIRMATION (mutation succès)
  // ══════════════════════════════════════════════════════════════════════════

  if (request.isSuccess && lastSubmitted) {
    return (
      <div className="flex flex-col gap-8">
        <header className="space-y-3 text-left">
          <div className="inline-flex size-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40">
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              className="size-6 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
            {t('sent.eyebrow')}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">{t('sent.title')}</h1>
          <p className="text-muted-foreground max-w-sm text-sm">
            {lastSubmitted.email
              ? t('sent.descriptionEmail', { email: lastSubmitted.email })
              : t('sent.descriptionPhone', {
                  phone: lastSubmitted.phoneE164 ?? '',
                })}
          </p>
        </header>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            onClick={handleEnterCode}
            className="h-12 w-full rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md"
          >
            {t('sent.enterCode')}
          </Button>
          <Button type="button" variant="ghost" onClick={handleChangeContact} className="w-full">
            {t('sent.changeContact')}
          </Button>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉTAT 1 — FORMULAIRE
  // ══════════════════════════════════════════════════════════════════════════

  return (
    <ForgotPasswordForm
      onSubmit={handleSubmit}
      isPending={request.isPending}
      error={error}
      onDismiss={() => setError(null)}
      initialEmail={initialEmail}
      initialPhoneE164={initialPhoneE164}
    />
  );
}

ForgotPasswordFlow.displayName = 'ForgotPasswordFlow';
