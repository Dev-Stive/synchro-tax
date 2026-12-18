/**
 * Rôle : **Flow d'inscription** — orchestre le `<RegisterForm>` avec
 * le hook `useRegister`. Traduit les `RegisterFormValues` (contrat
 * frontend) vers le body `RegisterRequest` (contrat backend) :
 *
 *   - **Ajoute `locale`** — lu via `useLocale()` de next-intl.
 *   - **Ajoute `orgSlug`** conditionnellement — si `organization`
 *     fourni (register org-scoped, `/v1/auth/register/<slug>`).
 *   - **Confirmation org-scoped** — avant l'appel réseau, présente
 *     le nom du portail et les coordonnées qui seront associées au
 *     nouvel accès client. L'inscription générique reste inchangée.
 *   - **Conserve `email` ET `phoneE164`** — les deux sont maintenant
 *     requis par le form, le body les transmet directement.
 *   - **Conserve `acceptedConsents`** tel quel — déjà formaté
 *     contrat par le form (2 entrées avec `consent` +
 *     `documentVersion`).
 *
 * **Gestion des erreurs** :
 *   - `useRegister.onError` → conserve l'`ApiError` complet pour que
 *     `<FormError>` affiche le titre et toutes les erreurs Zod par champ.
 *   - Après confirmation, le hook `useRegister` redirige vers
 *     `/verify?email=...&phone=...&org=...` sur SUCCÈS —
 *     le flow n'a AUCUNE logique de navigation post-succès.
 *
 * ⚠️ **PAS de state global** — pas de `useAuth`, pas de `setSession`,
 *    pas de cache. Le compte est créé en `pending_verification`,
 *    l'utilisateur n'est PAS authentifié après register.
 *
 * ⚠️ **`error` reset sur chaque submit** — `setError(null)` avant
 *    `register.mutate()`. Évite qu'un ancien message reste affiché.
 *
 * Dépend de :
 *   - `next-intl` (`useLocale`)
 *   - `react` (`useCallback`, `useState`)
 *   - `@/components/auth/register-form` (`RegisterForm`,
 *     `RegisterFormValues`)
 *   - `@/features/auth/hooks/auth/use-register` (`useRegister`)
 *   - `@/lib/api/errors` (`ApiError`, `toApiError`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/register/page.tsx`
 *   - `app/[locale]/(auth)/register/[slug]/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges, user_consents)
 *   - `0024_organization_marketplace` (registerForOrg → business_party)
 */

'use client';

import { useCallback, useState } from 'react';
import { useLocale } from 'next-intl';

import type { PublicOrganizationLookup } from '@workspace/contracts';
import { useTranslations } from 'next-intl';

import { FormTransitionStatus } from '@/components/form/form-transition-status';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { OrganizationAuthLogo } from '@/components/auth/organization-auth-logo';
import { RegisterForm, type RegisterFormValues } from '@/components/auth/register-form';
import { useRegister } from '@/features/auth/hooks/auth/use-register';
import { toApiError, type ApiError } from '@/lib/api/errors';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<RegisterFlow>`.
 */
export interface RegisterFlowProps {
  /**
   * Organisation cible — chargée par la page Server Component
   * `[locale]/(auth)/register/[slug]/page.tsx`.
   *
   * ⚠️ **PAS de `slug` en prop** — la page résout le slug vers
   *    l'objet complet, le flow n'a aucune logique de fetch.
   */
  organization?: PublicOrganizationLookup;

  /** Slug from the route, retained when the organization lookup is unavailable. */
  organizationSlug?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow d'inscription complet.
 *
 * @example Register générique
 *   ```tsx
 *   <RegisterFlow />
 *   ```
 *
 * @example Register org-scoped
 *   ```tsx
 *   const org = await getLookup(slug);
 *   if (!org) notFound();
 *   <RegisterFlow organization={org} />
 *   ```
 */
export function RegisterFlow({ organization, organizationSlug }: RegisterFlowProps) {
  const locale = useLocale();
  const transitionsT = useTranslations('common.authTransitions');
  const confirmationT = useTranslations('auth.register.portalConfirmation');
  const [error, setError] = useState<ApiError | string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState<RegisterFormValues | null>(null);
  const organizationName =
    organization?.displayName ?? organizationSlug ?? confirmationT('organizationFallback');
  const scopedSlug = organization?.slug ?? organizationSlug;

  // ══════════════════════════════════════════════════════════════════════════
  // HOOK — useRegister (mutation + redirect vers /verify)
  // ══════════════════════════════════════════════════════════════════════════

  const register = useRegister({
    onSuccess: () => {
      setIsConfirmationOpen(false);
      setPendingValues(null);
      setIsRedirecting(true);
    },
    onError: (err) => {
      const apiErr = toApiError(err);
      setIsConfirmationOpen(false);
      setPendingValues(null);
      setError(apiErr);
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Soumission du form — reset erreur, traduit vers le body contrat,
   * appelle la mutation.
   *
   * ⚠️ **`email` ET `phoneE164` transmis ensemble** — les deux sont
   *    requis par l'UI. Le backend accepte au moins un, mais avec
   *    les deux il enregistre les deux et peut proposer la
   *    vérification par l'un ou l'autre canal.
   *
   * ⚠️ **`locale` ajouté ici** — le form n'a pas à connaître la
   *    locale courante.
   *
   * ⚠️ **`orgSlug` conditionnel** — passé UNIQUEMENT si
   *    `organization` est fourni.
   */
  const submitRegistration = useCallback(
    (values: RegisterFormValues) => {
      setError(null);
      register.mutate({
        fullName: values.fullName,
        email: values.email,
        phoneE164: values.phoneE164,
        password: values.password,
        locale,
        acceptedConsents: values.acceptedConsents,
        ...((organization?.slug ?? organizationSlug)
          ? { orgSlug: organization?.slug ?? organizationSlug }
          : {}),
      });
    },
    [register, locale, organization, organizationSlug],
  );

  const handleSubmit = useCallback(
    (values: RegisterFormValues) => {
      if (!scopedSlug) {
        submitRegistration(values);
        return;
      }

      setError(null);
      setPendingValues(values);
      setIsConfirmationOpen(true);
    },
    [scopedSlug, submitRegistration],
  );

  const handleConfirmRegistration = useCallback(() => {
    if (pendingValues) submitRegistration(pendingValues);
  }, [pendingValues, submitRegistration]);

  const handleConfirmationOpenChange = useCallback((open: boolean) => {
    setIsConfirmationOpen(open);
    if (!open) setPendingValues(null);
  }, []);

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU
  // ══════════════════════════════════════════════════════════════════════════

  return (
    <>
      {isRedirecting ? (
        <FormTransitionStatus label={transitionsT('accountCreated')} />
      ) : (
        <RegisterForm
          organization={organization}
          organizationSlug={scopedSlug}
          onSubmit={handleSubmit}
          isPending={register.isPending}
          error={error}
          onDismiss={() => setError(null)}
        />
      )}
      {scopedSlug && pendingValues ? (
        <ConfirmDialog
          open={isConfirmationOpen}
          onOpenChange={handleConfirmationOpenChange}
          onConfirm={handleConfirmRegistration}
          title={confirmationT('title', { organization: organizationName })}
          description={confirmationT('description', { organization: organizationName })}
          confirmLabel={register.isPending ? confirmationT('submitting') : confirmationT('confirm')}
          cancelLabel={confirmationT('cancel')}
          isPending={register.isPending}
          size="comfortable"
        >
          <div className="space-y-4">
            <div className="bg-muted/50 border-border flex items-center gap-3 rounded-xl border p-4">
              <OrganizationAuthLogo
                src={organization?.logoUrl}
                className="size-12 rounded-lg ring-0"
              />
              <div className="min-w-0">
                <p className="truncate font-semibold">{organizationName}</p>
                <p className="text-muted-foreground text-xs">{confirmationT('portalLabel')}</p>
              </div>
            </div>
            <div className="bg-muted/30 space-y-2 rounded-xl p-4 text-sm">
              <p className="font-medium">{confirmationT('accountDetails')}</p>
              <p>{pendingValues.fullName}</p>
              <p>{pendingValues.email}</p>
              <p>{pendingValues.phoneE164}</p>
            </div>
            <p className="text-muted-foreground text-sm leading-6">{confirmationT('scope')}</p>
          </div>
        </ConfirmDialog>
      ) : null}
    </>
  );
}

RegisterFlow.displayName = 'RegisterFlow';
