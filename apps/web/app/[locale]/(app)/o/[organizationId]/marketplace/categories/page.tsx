import { CategoriesList } from '@/features/marketplace/categories/list';

/**
 * Page organisationnelle des catégories globales sélectionnées.
 *
 * @param props Paramètres asynchrones de la route Next.js.
 * @returns Liste des catégories disponibles dans l'organisation.
 */
export default async function Page({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  return <CategoriesList scope="organization" organizationId={organizationId} />;
}
