/**
 * Rôle : Page de connexion personnalisée pour une organisation identifiée
 * par son slug (`<slug>.guc.cm/login` ou `/fr/login/<slug>`). Affiche le
 * logo, le hero text et applique le thème JSONB (couleurs, radius, police).
 *
 * Server Component — charge l'organisation via `getPublicOrganization(slug)`
 * avec cache 60s. 404 si le slug n'existe pas ou n'est pas public.
 *
 * Migration d'origine : 0024
 */

import { notFound } from 'next/navigation';
import { getPublicOrganization } from '@/features/marketplace/api';
import { LoginForm } from '@/components/auth/login-form';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function OrgLoginPage({ params }: Props) {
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
      className="bg-muted/30 flex min-h-screen items-center justify-center px-4"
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
          {org.loginHeroText && (
            <p className="text-muted-foreground mt-2 text-center text-sm">{org.loginHeroText}</p>
          )}
        </div>
        <LoginForm organizationSlug={slug} />
      </div>
    </div>
  );
}
