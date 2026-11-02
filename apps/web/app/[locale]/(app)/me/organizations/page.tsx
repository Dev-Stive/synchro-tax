/**
 * Rôle : Sélecteur « mes organisations ». Affiche les organisations où le
 * compte est staff (backoffice) et celles où il est client/fournisseur
 * (portail). Cliquer sur une carte route vers `/o/:orgId/dashboard` ou
 * `/portal/:slug`.
 *
 * Migration d'origine : 0024
 */

import { Link } from '@/i18n/navigation';
import { listMyOrganizations, type MyOrganization } from '@/features/me/organizations/api';

function routeFor(org: MyOrganization): string {
  if (org.kind === 'staff') return `/o/${org.id}/dashboard`;
  return `/portal/${org.slug ?? ''}`;
}

export default async function MyOrganizationsPage() {
  const orgs = await listMyOrganizations();
  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">Mes organisations</h1>
      {orgs.length === 0 ? (
        <p className="text-muted-foreground">Aucune organisation.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {orgs.map((o) => (
            <Link
              key={`${o.id}-${o.kind}`}
              href={routeFor(o)}
              className="hover:bg-muted flex items-center gap-3 rounded-lg border p-4"
            >
              {o.logoUrl && <img src={o.logoUrl} alt="" className="h-10 w-10" />}
              <div className="flex-1">
                <div className="font-semibold">{o.displayName}</div>
                <div className="text-muted-foreground text-xs">
                  {o.kind === 'staff'
                    ? `Staff${o.roleCode ? ` — ${o.roleCode}` : ''}`
                    : o.kind === 'customer'
                      ? 'Client'
                      : 'Fournisseur'}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
