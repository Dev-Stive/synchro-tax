/**
 * Rôle : Page d'inscription contextualisée par organisation.
 *
 * Le client arrive depuis `<slug>.guc.cm/register` (proxy Next.js) ou
 * `/fr/register/<slug>` (path-based). Il consent **explicitement** à
 * devenir client de l'org en remplissant ce formulaire — la
 * `business_party` est créée automatiquement côté API.
 *
 * Flow :
 *   1. Charge l'org (`getPublicOrganization(slug)` — 404 si inconnu).
 *   2. Affiche le formulaire (nom, email/téléphone, mot de passe,
 *      consentements) — style thematisé par `org.theme`.
 *   3. `POST /v1/auth/register/:slug` → 201.
 *   4. Redirige vers `/[locale]/login/<slug>?next=/portal/<slug>` avec
 *      un message "Vérifiez votre email/téléphone".
 *
 * Migration d'origine : 0024_organization_marketplace,
 *   0025_user_sessions_context_org
 */

import { notFound } from 'next/navigation';
import { getPublicOrganization } from '@/features/marketplace/api';
import { RegisterForOrgForm } from '@/features/auth/components/register-for-org-form';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function RegisterForOrgPage({ params }: Props) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug);
  if (!org) notFound();

  const theme = (org.theme ?? {}) as {
    primaryColor?: string;
    fontFamily?: string;
    borderRadius?: string;
  };

  return (
    <div
      className="bg-muted/30 flex min-h-screen items-center justify-center px-4 py-10"
      style={{
        backgroundImage: org.loginBackgroundUrl ? `url(${org.loginBackgroundUrl})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div
        className="bg-background w-full max-w-md rounded-xl p-8 shadow-lg"
        style={{
          borderRadius: theme.borderRadius === 'none' ? 0 : undefined,
          fontFamily: theme.fontFamily ? `${theme.fontFamily}, system-ui` : undefined,
        }}
      >
        <div className="mb-6 flex flex-col items-center">
          {org.logoUrl && (
            <img src={org.logoUrl} alt={org.displayName} className="mb-4 h-16 w-16" />
          )}
          <h1 className="text-2xl font-bold">{org.displayName}</h1>
          <p className="text-muted-foreground mt-2 text-center text-sm">
            {org.loginHeroText ?? `Créez votre compte pour rejoindre ${org.displayName}.`}
          </p>
        </div>
        <RegisterForOrgForm
          slug={slug}
          organizationName={org.displayName}
          primaryColor={theme.primaryColor}
        />
      </div>
    </div>
  );
}
