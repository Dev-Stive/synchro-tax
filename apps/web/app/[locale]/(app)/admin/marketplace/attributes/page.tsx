import type { ProductTypeResponseScope } from '@workspace/contracts';

import { AttributesList } from '@/features/marketplace/attributes/list';

const PRODUCT_TYPE_SCOPES = [
  'fashion',
  'footwear',
  'electronics',
  'food',
  'home',
  'beauty',
  'service',
  'digital',
  'other',
] as const satisfies readonly ProductTypeResponseScope[];

function isProductTypeScope(value: string | undefined): value is ProductTypeResponseScope {
  return PRODUCT_TYPE_SCOPES.some((scope) => scope === value);
}

/**
 * Route d'administration plateforme du catalogue d'attributs par scope.
 *
 * @param props Paramètres de recherche contenant le scope préselectionné.
 * @returns Catalogue partagé, filtré sur le scope valide ou le scope mode.
 */
export default async function MarketplaceAttributesPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const { scope } = await searchParams;
  const initialScope = isProductTypeScope(scope) ? scope : 'fashion';
  return <AttributesList initialScope={initialScope} />;
}
