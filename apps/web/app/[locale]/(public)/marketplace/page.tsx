/**
 * Rôle : Marketplace publique — liste des organisations publiées.
 *
 * Server Component — fetch avec `revalidate: 30`. Aucun cookie n'est requis
 * (route publique). Si `search`/`countryCode`/`featured` sont présents dans
 * `searchParams`, ils sont transmis à l'API.
 *
 * Migration d'origine : 0024
 */

import { Link } from '@/i18n/routing';
import { listMarketplace } from '@/features/marketplace/api';
import { OrganizationCard } from '@/features/marketplace/components/organization-card';
import { MarketplaceFilters } from '@/features/marketplace/components/marketplace-filters';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    countryCode?: string;
    featured?: string;
    search?: string;
    cursor?: string;
  }>;
}

export default async function MarketplacePage({ searchParams }: Props) {
  const sp = await searchParams;
  const data = await listMarketplace({
    countryCode: sp.countryCode,
    featured: sp.featured === 'true',
    search: sp.search,
    cursor: sp.cursor,
    limit: 20,
  });

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Marketplace GUC</h1>
        <p className="text-muted-foreground mt-2">
          Découvrez les entreprises qui utilisent GUC pour gérer leur comptabilité, fiscalité et
          facturation.
        </p>
      </header>

      <MarketplaceFilters initial={sp} />

      {data.items.length === 0 ? (
        <p className="text-muted-foreground mt-12 text-center">
          Aucune organisation ne correspond à votre recherche.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((org) => (
            <OrganizationCard key={org.id} org={org} />
          ))}
        </div>
      )}

      {data.nextCursor && (
        <div className="mt-8 text-center">
          <Link
            href={{ pathname: '/marketplace', query: { ...sp, cursor: data.nextCursor } }}
            className="hover:bg-muted inline-block rounded-md border px-4 py-2"
          >
            Voir plus
          </Link>
        </div>
      )}
    </div>
  );
}
