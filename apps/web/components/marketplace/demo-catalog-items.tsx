'use client';

import Image from 'next/image';
import { useMemo, useState, type FormEvent } from 'react';
import {
  Box,
  CheckCircle2,
  CircleAlert,
  Eye,
  FolderTree,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Link } from '@/i18n/navigation';
import {
  demoCatalogItems,
  demoMarketplaceCategories,
  formatCatalogPrice,
  type DemoCatalogItem,
  type DemoMarketplaceCategory,
} from '@/features/marketplace/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type ItemFilter = 'all' | 'product' | 'service';

export function DemoCatalogItemsPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [items, setItems] = useState(demoCatalogItems);
  const [categories, setCategories] = useState(demoMarketplaceCategories);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemFilter, setItemFilter] = useState<ItemFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<DemoCatalogItem | null>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('fr');
    return items.filter((item) => {
      const matchesQuery =
        !normalized ||
        `${item.name} ${item.sku} ${item.tags.join(' ')}`
          .toLocaleLowerCase('fr')
          .includes(normalized);
      return (
        matchesQuery &&
        (itemFilter === 'all' || item.kind === itemFilter) &&
        (categoryFilter === 'all' || item.categoryId === categoryFilter) &&
        (statusFilter === 'all' || (statusFilter === 'active' ? item.isActive : !item.isActive))
      );
    });
  }, [categoryFilter, itemFilter, items, query, statusFilter]);

  const productsCount = items.filter((item) => item.kind === 'product').length;
  const servicesCount = items.filter((item) => item.kind === 'service').length;
  const featuredCount = items.filter((item) => item.isFeatured).length;
  const lowStockCount = items.filter(
    (item) => item.kind === 'product' && item.stockQuantity !== null && item.stockQuantity <= 7,
  ).length;

  function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name')).trim();
    const categoryId = String(formData.get('categoryId')) || null;
    const category = categories.find((entry) => entry.id === categoryId);
    const slug = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const item: DemoCatalogItem = {
      id: crypto.randomUUID(),
      organizationId,
      kind: String(formData.get('kind')) as DemoCatalogItem['kind'],
      sku: String(formData.get('sku')).trim(),
      name,
      slug,
      description: String(formData.get('description')).trim(),
      unit: String(formData.get('unit')).trim(),
      unitPrice: Number(formData.get('unitPrice')),
      currency: 'XAF',
      imageUrl: category?.imageUrl ?? demoCatalogItems[0]!.imageUrl,
      defaultTaxRatePercent: null,
      categoryId,
      productTypeCode: null,
      tags: [],
      isFeatured: false,
      viewCount: 0,
      stockQuantity:
        formData.get('stockQuantity') === '' ? null : Number(formData.get('stockQuantity')),
      isActive: true,
    };
    setItems((current) => [item, ...current]);
    setCreateOpen(false);
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link href={paths.marketplace.root} className="hover:text-foreground">
          Marketplace
        </Link>
        <span>/</span>
        <span>Catalogue</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">VOTRE VITRINE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Catalogue des articles
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Gérez les produits et services proposés par l’organisation, leurs prix, leurs catégories
            et leur disponibilité.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-10 gap-2 px-4 text-sm"
            render={<Link href={paths.marketplace.categories} />}
          >
            <FolderTree className="size-4" />
            Catégories
          </Button>
          <Button className="h-10 gap-2 px-4 text-sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Nouvel article
          </Button>
        </div>
      </header>

      <section
        aria-label="Résumé du catalogue"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Metric
          label="Articles au catalogue"
          value={String(items.length)}
          detail="Produits et services"
          icon={Package}
          tone="blue"
        />
        <Metric
          label="Produits"
          value={String(productsCount)}
          detail="Articles avec prix et unité"
          icon={Box}
          tone="green"
        />
        <Metric
          label="Services"
          value={String(servicesCount)}
          detail="Prestations disponibles"
          icon={ShoppingBag}
          tone="violet"
        />
        <Metric
          label="À vérifier"
          value={String(lowStockCount)}
          detail={`${featuredCount} mise${featuredCount === 1 ? '' : 's'} en avant`}
          icon={CircleAlert}
          tone="amber"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border bg-muted/20 flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">Rechercher un article</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par nom, référence ou mot-clé"
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none"
            />
          </label>
          <label className="sr-only" htmlFor="catalog-category">
            Catégorie
          </label>
          <select
            id="catalog-category"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="border-border bg-background h-10 min-w-48 rounded-lg border px-3 text-sm"
          >
            <option value="all">Toutes les catégories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="catalog-status">
            Disponibilité
          </label>
          <select
            id="catalog-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
            className="border-border bg-background h-10 min-w-40 rounded-lg border px-3 text-sm"
          >
            <option value="all">Tous les états</option>
            <option value="active">Actifs</option>
            <option value="inactive">Inactifs</option>
          </select>
        </div>
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <div
            className="bg-muted flex flex-wrap gap-1 rounded-lg p-1"
            role="tablist"
            aria-label="Type d’article"
          >
            {(['all', 'product', 'service'] as const).map((filter) => (
              <button
                key={filter}
                role="tab"
                aria-selected={itemFilter === filter}
                onClick={() => setItemFilter(filter)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${itemFilter === filter ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {filter === 'all' ? 'Tout' : filter === 'product' ? 'Produits' : 'Services'}
              </button>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">
            {filtered.length} résultat{filtered.length === 1 ? '' : 's'} · Stock non suivi affiché «
            — »
          </p>
        </div>
        {filtered.length ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => (
              <CatalogCard
                key={item.id}
                item={item}
                categories={categories}
                onOpen={() => setSelectedItem(item)}
              />
            ))}
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <span className="bg-muted text-muted-foreground mx-auto inline-flex size-12 items-center justify-center rounded-xl">
              <Search className="size-5" />
            </span>
            <h2 className="mt-4 font-semibold">Aucun article trouvé</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Changez les filtres ou ajoutez un article au catalogue.
            </p>
            <Button className="mt-4 gap-2" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Ajouter un article
            </Button>
          </div>
        )}
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Catalogue de démonstration · photos d’illustration issues d’Unsplash
      </p>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ajouter un article</DialogTitle>
            <DialogDescription>
              Créez un produit ou un service dans le catalogue de démonstration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addItem} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">
                Nom
                <input
                  name="name"
                  required
                  maxLength={200}
                  placeholder="Ex. Café Arabica 250 g"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Type
                <select
                  name="kind"
                  defaultValue="product"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                >
                  <option value="product">Produit</option>
                  <option value="service">Service</option>
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Référence SKU
                <input
                  name="sku"
                  required
                  maxLength={40}
                  pattern="[A-Za-z0-9._-]{1,40}"
                  placeholder="Ex. CAF-ARA-250"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Catégorie
                <select
                  name="categoryId"
                  defaultValue=""
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                >
                  <option value="">Sans catégorie</option>
                  {categories
                    .filter((entry) => entry.isActive)
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Prix unitaire
                <input
                  name="unitPrice"
                  type="number"
                  min="0"
                  step="1"
                  required
                  placeholder="0"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Unité de vente
                <input
                  name="unit"
                  maxLength={40}
                  placeholder="pièce, kg, trajet…"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                Stock (laisser vide si non suivi)
                <input
                  name="stockQuantity"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Quantité disponible"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                Description
                <textarea
                  name="description"
                  maxLength={2000}
                  rows={3}
                  placeholder="Décrivez le produit ou la prestation"
                  className="border-border bg-background mt-1.5 w-full resize-y rounded-lg border px-3 py-2 font-normal"
                />
              </label>
            </div>
            <p className="text-muted-foreground rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
              Prix en XAF. Le taux de taxe est laissé vide jusqu’à validation de la règle
              applicable.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="gap-2">
                <Plus className="size-4" />
                Créer l’article
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selectedItem !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selectedItem && (
            <ItemDetail
              item={selectedItem}
              category={categories.find((category) => category.id === selectedItem.categoryId)}
              onClose={() => setSelectedItem(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function CatalogCard({
  item,
  categories,
  onOpen,
}: {
  item: DemoCatalogItem;
  categories: DemoMarketplaceCategory[];
  onOpen: () => void;
}) {
  const category = categories.find((entry) => entry.id === item.categoryId);
  const isLowStock = item.stockQuantity !== null && item.stockQuantity <= 7;
  return (
    <article className="border-border bg-card group overflow-hidden rounded-xl border transition hover:-translate-y-0.5 hover:shadow-md">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <div className="bg-muted relative aspect-[16/10] overflow-hidden">
          <Image
            src={item.imageUrl}
            alt={`Visuel illustratif : ${item.name}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
            {item.isFeatured ? (
              <span className="bg-background/90 text-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur">
                <Sparkles className="size-3" />À la une
              </span>
            ) : (
              <span />
            )}
            {item.isActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-1 text-[11px] font-medium text-white">
                <CheckCircle2 className="size-3" />
                Actif
              </span>
            ) : (
              <span className="bg-muted/95 text-muted-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium">
                <X className="size-3" />
                Inactif
              </span>
            )}
          </div>
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-primary truncate text-xs font-medium">
                {category?.name ?? 'Sans catégorie'} ·{' '}
                {item.kind === 'product' ? 'Produit' : 'Service'}
              </p>
              <h2 className="mt-1 truncate font-semibold tracking-tight">{item.name}</h2>
              <p className="text-muted-foreground mt-1 line-clamp-2 min-h-10 text-xs leading-relaxed">
                {item.description}
              </p>
            </div>
            <span className="bg-primary/8 text-primary inline-flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Package className="size-4" />
            </span>
          </div>
          <div className="border-border flex items-end justify-between gap-3 border-t pt-3">
            <div>
              <p className="text-muted-foreground text-xs">Prix · {item.unit || 'unité'}</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums">
                {formatCatalogPrice(item.unitPrice, item.currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-muted-foreground text-xs">
                {item.kind === 'service' ? 'Référence' : 'Stock'}
              </p>
              {item.kind === 'service' ? (
                <p className="mt-0.5 max-w-28 truncate text-sm font-medium">{item.sku}</p>
              ) : (
                <p
                  className={`mt-0.5 text-sm font-semibold tabular-nums ${isLowStock ? 'text-amber-700 dark:text-amber-400' : ''}`}
                >
                  {item.stockQuantity === null
                    ? '—'
                    : item.stockQuantity === 0
                      ? 'Épuisé'
                      : item.stockQuantity}
                </p>
              )}
            </div>
          </div>
        </div>
      </button>
      <div className="border-border bg-muted/15 flex items-center justify-between border-t px-4 py-2.5">
        <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
          <Tag className="size-3.5" />
          {item.sku}
        </span>
        <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
          <Eye className="size-3.5" />
          {item.viewCount} vues
        </span>
      </div>
    </article>
  );
}

function ItemDetail({
  item,
  category,
  onClose,
}: {
  item: DemoCatalogItem;
  category?: DemoMarketplaceCategory;
  onClose: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{item.name}</DialogTitle>
        <DialogDescription>
          {item.sku} · {item.kind === 'product' ? 'Produit' : 'Service'} ·{' '}
          {category?.name ?? 'Sans catégorie'}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.8fr)]">
        <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-xl">
          <Image
            src={item.imageUrl}
            alt={`Visuel illustratif : ${item.name}`}
            fill
            sizes="(max-width: 640px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-muted-foreground text-xs">Prix unitaire</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatCatalogPrice(item.unitPrice, item.currency)}
            </p>
            <p className="text-muted-foreground mt-1 text-sm">Par {item.unit || 'unité'}</p>
          </div>
          <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
          <div className="grid grid-cols-2 gap-3">
            <DetailField label="État" value={item.isActive ? 'Actif' : 'Inactif'} />
            <DetailField
              label="Stock"
              value={item.stockQuantity === null ? 'Non suivi' : String(item.stockQuantity)}
            />
            <DetailField
              label="Taux de taxe par défaut"
              value={
                item.defaultTaxRatePercent === null
                  ? 'Non renseigné'
                  : `${item.defaultTaxRatePercent} %`
              }
            />
            <DetailField label="Vues" value={String(item.viewCount)} />
          </div>
          {item.tags.length > 0 && (
            <div>
              <p className="text-muted-foreground mb-2 text-xs font-medium">Mots-clés</p>
              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((tag) => (
                  <span key={tag} className="bg-muted rounded-full px-2.5 py-1 text-xs">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      </DialogFooter>
    </>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-border rounded-lg border p-3">
      <p className="text-muted-foreground text-[11px]">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Package;
  tone: 'blue' | 'green' | 'violet' | 'amber';
}) {
  const colors = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  };
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${colors[tone]}`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}
