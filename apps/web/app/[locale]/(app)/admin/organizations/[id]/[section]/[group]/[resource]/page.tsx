import { notFound } from 'next/navigation';

import { OrganizationPlannedScopedResourcePage } from '@/features/organizations/scoped-resources/planned-resource-page';
import { findPlannedOrganizationResource } from '@/features/organizations/organizations/scoped-resource-catalog';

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

  return (
    <OrganizationPlannedScopedResourcePage
      organizationId={id}
      resourceId={match.resourceId}
      groupKey={match.group.key}
    />
  );
}
