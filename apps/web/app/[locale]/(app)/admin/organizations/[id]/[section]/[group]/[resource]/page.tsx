import { notFound } from 'next/navigation';

import { OrganizationPlannedScopedResourcePage } from '@/features/organizations/scoped-resources/planned-resource-page';
import { findPlannedOrganizationResource } from '@/features/organizations/organizations/scoped-resource-catalog';
import { serverHttp } from '@/lib/api/server';
import type {
  DeclarationCase,
  DeclarationEvent,
  DeclarationReviewFlag,
} from '@/features/declarations/types';

/**
 * Prépare une route d'organisation pour un futur écran de consultation
 * plateforme. Les clés de la route sont vérifiées dans le registre avant
 * d'afficher l'en-tête; aucun endpoint métier n'est appelé ici.
 */
export default async function PlannedOrganizationResourceRoute({
  params,
}: {
  params: Promise<{ id: string; section: string; group: string; resource: string }>;
}) {
  const { id, section, group, resource } = await params;
  const match = findPlannedOrganizationResource(section, group, resource);

  if (!match) {
    notFound();
  }

  if (match.group.key === 'declarations') {
    const snapshot = await serverHttp.get<{
      cases: DeclarationCase[];
      events: DeclarationEvent[];
      flags: DeclarationReviewFlag[];
    }>(`/v1/platform/organizations/${id}/declarations`);
    const resource = match.resourceId;
    const casesById = new Map(snapshot.cases.map((item) => [item.id, item.reference]));
    return (
      <main className="mx-auto max-w-7xl space-y-6 p-8">
        <header>
          <p className="text-muted-foreground text-sm">Organisation {id}</p>
          <h1 className="text-2xl font-semibold">
            {resource === 'declaration-cases'
              ? 'Dossiers de déclaration'
              : resource === 'declaration-events'
                ? 'Historique des déclarations'
                : 'Alertes de revue'}
          </h1>
          <p className="text-muted-foreground text-sm">Consultation plateforme en lecture seule.</p>
        </header>
        {resource === 'declaration-cases' && (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="p-3">Référence</th>
                  <th className="p-3">Statut</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Création</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.cases.map((item) => (
                  <tr className="border-b last:border-0" key={item.id}>
                    <td className="p-3">{item.reference}</td>
                    <td className="p-3">{item.status}</td>
                    <td className="p-3">{item.kind}</td>
                    <td className="p-3">{new Date(item.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {resource === 'declaration-events' && (
          <div className="space-y-3">
            {snapshot.events.length === 0 ? (
              <p className="text-muted-foreground rounded-lg border p-5 text-sm">
                Aucun événement.
              </p>
            ) : (
              snapshot.events.map((event) => (
                <article className="rounded-lg border p-4" key={event.id}>
                  <p className="font-medium">
                    {casesById.get(event.declaration_case_id) ?? event.declaration_case_id} ·{' '}
                    {event.to_status
                      ? `${event.from_status ?? 'Créé'} → ${event.to_status}`
                      : event.event_type}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {new Date(event.occurred_at).toLocaleString()}
                    {event.note ? ` · ${event.note}` : ''}
                  </p>
                </article>
              ))
            )}
          </div>
        )}
        {resource === 'declaration-review-flags' && (
          <div className="space-y-3">
            {snapshot.flags.length === 0 ? (
              <p className="text-muted-foreground rounded-lg border p-5 text-sm">Aucune alerte.</p>
            ) : (
              snapshot.flags.map((flag) => (
                <article className="rounded-lg border p-4" key={flag.id}>
                  <p className="font-medium">
                    {casesById.get(flag.declaration_case_id) ?? flag.declaration_case_id} ·{' '}
                    {flag.reason === 'entry_corrected' ? 'Écriture corrigée' : 'Écriture annulée'}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Écriture {flag.accounting_entry_id} ·{' '}
                    {new Date(flag.detected_at).toLocaleString()} ·{' '}
                    {flag.resolved_at ? 'Résolue' : 'Ouverte'}
                  </p>
                </article>
              ))
            )}
          </div>
        )}
      </main>
    );
  }

  return (
    <OrganizationPlannedScopedResourcePage
      organizationId={id}
      resourceId={match.resourceId}
      groupKey={match.group.key}
    />
  );
}
