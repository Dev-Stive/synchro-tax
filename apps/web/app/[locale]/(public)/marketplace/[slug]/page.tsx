/**
 * Rôle : Page publique d'une organisation publiée. Affiche cover, logo,
 * description, CTA « Rejoindre » (qui dirige vers login/register avec
 * `?next=/invitations/...` ou vers la création d'un compte client).
 *
 * 404 natif Next.js si le slug n'existe pas.
 *
 * Migration d'origine : 0024
 */

import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { getPublicOrganization } from '@/features/marketplace/api';
import { PageContainer } from '@/components/layout/page-container';
import { OrganizationNotFound } from '@/components/common/organization-not-found';
import { Button } from '@workspace/ui/components/button';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function OrganizationMarketplacePage({ params }: Props) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug);
  if (!org) notFound();

  if (!org) {
    return (
      <PageContainer size="default">
        <OrganizationNotFound
          slug={slug}
          backHref="/marketplace"
          backLabel="Retour au marketplace"
          action={
            <Button render={<Link href="/support" />} variant="outline">
              Contacter le support
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      {org.coverUrl && (
        <div
          className="mb-8 h-56 w-full rounded-xl bg-cover bg-center"
          style={{ backgroundImage: `url(${org.coverUrl})` }}
        />
      )}

      <div className="flex items-start gap-6">
        {org.logoUrl && (
          <img
            src={org.logoUrl}
            alt={org.displayName}
            className="h-20 w-20 rounded-full border bg-white object-contain"
          />
        )}
        <div>
          <h1 className="text-3xl font-bold">{org.displayName}</h1>
          {org.websiteUrl && (
            <a
              href={org.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="text-primary text-sm underline"
            >
              {org.websiteUrl}
            </a>
          )}
        </div>
      </div>

      {org.longDescription && (
        <div
          className="prose mt-8 max-w-none"
          dangerouslySetInnerHTML={{ __html: org.longDescription }}
        />
      )}

      <div className="mt-10 flex gap-3">
        <Link
          href={{ pathname: '/register', query: { org: slug } }}
          className="bg-primary text-primary-foreground rounded-md px-4 py-2 hover:opacity-90"
        >
          Créer un compte client
        </Link>
        <Link
          href={{ pathname: '/login', query: { org: slug } }}
          className="hover:bg-muted rounded-md border px-4 py-2"
        >
          Se connecter
        </Link>
      </div>
    </div>
  );
}
