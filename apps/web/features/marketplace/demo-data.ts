export type DemoMarketplaceCategory = {
  id: string;
  organizationId: string;
  parentId: string | null;
  code: string;
  name: string;
  description: string;
  imageUrl: string;
  iconName: string;
  sortOrder: number;
  isActive: boolean;
};

export type DemoCatalogItem = {
  id: string;
  organizationId: string;
  kind: 'product' | 'service';
  sku: string;
  name: string;
  slug: string;
  description: string;
  unit: string;
  unitPrice: number;
  currency: 'XAF';
  imageUrl: string;
  defaultTaxRatePercent: number | null;
  categoryId: string | null;
  productTypeCode: string | null;
  tags: string[];
  isFeatured: boolean;
  viewCount: number;
  stockQuantity: number | null;
  isActive: boolean;
};

export const demoCategoryImages = {
  cattle:
    'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=960&q=80',
  coffee:
    'https://images.unsplash.com/photo-1774801935511-27e25187f12d?auto=format&fit=crop&w=960&q=80',
  honey:
    'https://images.unsplash.com/photo-1794231818970-7612359562d2?auto=format&fit=crop&w=960&q=80',
  craft:
    'https://images.unsplash.com/photo-1777566131330-8f2c8b497847?auto=format&fit=crop&w=960&q=80',
  dairy:
    'https://images.unsplash.com/photo-1768850418251-17480117ac9b?auto=format&fit=crop&w=960&q=80',
  pepper:
    'https://images.unsplash.com/photo-1590456326842-93128b8b4cdd?auto=format&fit=crop&w=960&q=80',
} as const;

export const demoMarketplaceCategories: DemoMarketplaceCategory[] = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: null,
    code: 'elevage',
    name: 'Élevage',
    description: 'Animaux, lait et produits issus de l’exploitation.',
    imageUrl: demoCategoryImages.cattle,
    iconName: 'Wheat',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: '40000000-0000-4000-8000-000000000001',
    code: 'bovins',
    name: 'Bovins',
    description: 'Bétail disponible à la vente.',
    imageUrl: demoCategoryImages.cattle,
    iconName: 'Wheat',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: '40000000-0000-4000-8000-000000000001',
    code: 'produits-laitiers',
    name: 'Produits laitiers',
    description: 'Lait frais et produits laitiers de l’exploitation.',
    imageUrl: demoCategoryImages.dairy,
    iconName: 'Milk',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000004',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: null,
    code: 'terroir',
    name: 'Produits du terroir',
    description: 'Produits agricoles et transformés de la région.',
    imageUrl: demoCategoryImages.coffee,
    iconName: 'Leaf',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000005',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: '40000000-0000-4000-8000-000000000004',
    code: 'cafe-cacao',
    name: 'Café & cacao',
    description: 'Productions locales conditionnées pour la vente.',
    imageUrl: demoCategoryImages.coffee,
    iconName: 'Coffee',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000006',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: '40000000-0000-4000-8000-000000000004',
    code: 'miel',
    name: 'Miel',
    description: 'Miel récolté et conditionné en pots.',
    imageUrl: demoCategoryImages.honey,
    iconName: 'Package',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000007',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: null,
    code: 'artisanat',
    name: 'Artisanat',
    description: 'Objets fabriqués à la main par des artisans locaux.',
    imageUrl: demoCategoryImages.craft,
    iconName: 'ShoppingBasket',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: '40000000-0000-4000-8000-000000000008',
    organizationId: '00000000-0000-4000-8000-000000000002',
    parentId: null,
    code: 'services',
    name: 'Services',
    description: 'Prestations liées aux activités de l’organisation.',
    imageUrl: demoCategoryImages.cattle,
    iconName: 'Truck',
    sortOrder: 4,
    isActive: false,
  },
];

export const demoCatalogItems: DemoCatalogItem[] = [
  {
    id: '50000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'BOV-TAU-001',
    name: 'Taurillon de boucherie',
    slug: 'taurillon-de-boucherie',
    description:
      'Jeune bovin issu de l’élevage de démonstration. Âge, poids et disponibilité à confirmer avant commande.',
    unit: 'tête',
    unitPrice: 350000,
    currency: 'XAF',
    imageUrl: demoCategoryImages.cattle,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000002',
    productTypeCode: null,
    tags: ['élevage', 'bovin', 'local'],
    isFeatured: true,
    viewCount: 124,
    stockQuantity: 12,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000002',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'LAIT-FRAIS-01',
    name: 'Lait frais de ferme',
    slug: 'lait-frais-de-ferme',
    description: 'Lait frais en bouteille. La photo illustre une fiche de catalogue fictive.',
    unit: 'bouteille 1 L',
    unitPrice: 1500,
    currency: 'XAF',
    imageUrl: demoCategoryImages.dairy,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000003',
    productTypeCode: null,
    tags: ['lait', 'ferme', 'frais'],
    isFeatured: false,
    viewCount: 86,
    stockQuantity: 36,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000003',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'CAF-ARA-250',
    name: 'Café Arabica des hauts plateaux',
    slug: 'cafe-arabica-hauts-plateaux',
    description: 'Café torréfié et conditionné en sachet de 250 g.',
    unit: 'sachet 250 g',
    unitPrice: 6500,
    currency: 'XAF',
    imageUrl: demoCategoryImages.coffee,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000005',
    productTypeCode: null,
    tags: ['café', 'arabica', 'terroir'],
    isFeatured: true,
    viewCount: 213,
    stockQuantity: 42,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000004',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'MIEL-MONT-500',
    name: 'Miel de montagne',
    slug: 'miel-de-montagne',
    description:
      'Miel conditionné en pot de 500 g. Exemple de fiche produit pour la démonstration.',
    unit: 'pot 500 g',
    unitPrice: 4800,
    currency: 'XAF',
    imageUrl: demoCategoryImages.honey,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000006',
    productTypeCode: null,
    tags: ['miel', 'naturel', 'local'],
    isFeatured: true,
    viewCount: 176,
    stockQuantity: 24,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000005',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'PIM-PEN-100',
    name: 'Piment séché de Penja',
    slug: 'piment-seche-de-penja',
    description: 'Piment séché en sachet de 100 g.',
    unit: 'sachet 100 g',
    unitPrice: 2200,
    currency: 'XAF',
    imageUrl: demoCategoryImages.pepper,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000004',
    productTypeCode: null,
    tags: ['piment', 'épice', 'terroir'],
    isFeatured: false,
    viewCount: 58,
    stockQuantity: 7,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000006',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'ART-PAN-014',
    name: 'Panier tressé artisanal',
    slug: 'panier-tresse-artisanal',
    description: 'Panier tressé à la main. Visuel illustratif, modèle et dimensions à confirmer.',
    unit: 'pièce',
    unitPrice: 12000,
    currency: 'XAF',
    imageUrl: demoCategoryImages.craft,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000007',
    productTypeCode: null,
    tags: ['artisanat', 'fait main'],
    isFeatured: false,
    viewCount: 39,
    stockQuantity: null,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000007',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'product',
    sku: 'FUR-FOI-020',
    name: 'Foin naturel en botte',
    slug: 'foin-naturel-en-botte',
    description: 'Botte de fourrage pour alimentation animale.',
    unit: 'botte',
    unitPrice: 3500,
    currency: 'XAF',
    imageUrl: demoCategoryImages.cattle,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000001',
    productTypeCode: null,
    tags: ['fourrage', 'élevage'],
    isFeatured: false,
    viewCount: 21,
    stockQuantity: 0,
    isActive: true,
  },
  {
    id: '50000000-0000-4000-8000-000000000008',
    organizationId: '00000000-0000-4000-8000-000000000002',
    kind: 'service',
    sku: 'SRV-TR-BOV-01',
    name: 'Transport de bétail',
    slug: 'transport-de-betail',
    description: 'Prestation de transport à planifier selon le trajet et le nombre d’animaux.',
    unit: 'trajet',
    unitPrice: 45000,
    currency: 'XAF',
    imageUrl: demoCategoryImages.cattle,
    defaultTaxRatePercent: null,
    categoryId: '40000000-0000-4000-8000-000000000008',
    productTypeCode: null,
    tags: ['transport', 'service'],
    isFeatured: false,
    viewCount: 14,
    stockQuantity: null,
    isActive: false,
  },
];

export function formatCatalogPrice(amount: number, currency = 'XAF'): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}
