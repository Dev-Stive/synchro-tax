'use client';

import Image from 'next/image';
import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  FolderTree,
  Layers,
  Package,
  Plus,
  Search,
  ShoppingBag,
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
  demoCategoryImages,
  demoMarketplaceCategories,
  type DemoMarketplaceCategory,
} from '@/features/marketplace/demo-data';
import { orgPaths } from '@/lib/constants/routes';

export function DemoMarketplaceCategoriesPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [categories, setCategories] = useState(demoMarketplaceCategories);
  const [items, setItems] = useState(demoCatalogItems);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<DemoMarketplaceCategory | null>(null);

  const normalized = query.trim().toLocaleLowerCase('fr');
  const filtered = useMemo(
    () =>
      categories.filter((category) => {
        const matchesQuery =
          !normalized ||
          `${category.name} ${category.code} ${category.description}`
            .toLocaleLowerCase('fr')
            .includes(normalized);
        return (
          matchesQuery &&
          (statusFilter === 'all' ||
            (statusFilter === 'active' ? category.isActive : !category.isActive))
        );
      }),
    [categories, normalized, statusFilter],
  );
  const roots = filtered.filter((category) => category.parentId === null);
  const children = filtered.filter((category) => category.parentId !== null);
  const isSearching = Boolean(normalized);
  const activeCount = categories.filter((category) => category.isActive).length;
  const parentCount = categories.filter((category) => category.parentId === null).length;
  const itemCategoryCount = new Set(
    items.filter((item) => item.categoryId).map((item) => item.categoryId),
  ).size;

  function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name')).trim();
    const code = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40);
    const category: DemoMarketplaceCategory = {
      id: crypto.randomUUID(),
      organizationId,
      parentId: String(formData.get('parentId')) || null,
      code,
      name,
      description: String(formData.get('description')).trim(),
      imageUrl: String(formData.get('imageUrl')),
      iconName: String(formData.get('iconName')),
      sortOrder: categories.length + 1,
      isActive: true,
    };
    setCategories((current) => [...current, category]);
    setCreateOpen(false);
  }

  function toggleActive(categoryId: string) {
    setCategories((current) =>
      current.map((category) =>
        category.id === categoryId ? { ...category, isActive: !category.isActive } : category,
      ),
    );
  }

  const visibleCategories = isSearching ? filtered : [...roots, ...children];

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link href={paths.marketplace.root} className="hover:text-foreground">
          Marketplace
        </Link>
        <span>/</span>
        <Link href={paths.marketplace.catalogItems} className="hover:text-foreground">
          Catalogue
        </Link>
        <span>/</span>
        <span>Catégories</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">
            ORGANISATION DU CATALOGUE
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Catégories</h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Structurez les produits et services avec des catégories et sous-catégories faciles à
            parcourir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-10 gap-2 px-4 text-sm"
            render={<Link href={paths.marketplace.catalogItems} />}
          >
            <ShoppingBag className="size-4" />
            Articles
          </Button>
          <Button className="h-10 gap-2 px-4 text-sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Nouvelle catégorie
          </Button>
        </div>
      </header>

      <section
        aria-label="Résumé des catégories"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Metric
          label="Catégories"
          value={String(categories.length)}
          detail="Structure hiérarchique"
          icon={FolderTree}
          tone="blue"
        />
        <Metric
          label="Actives"
          value={String(activeCount)}
          detail="Utilisables dans le catalogue"
          icon={CheckCircle2}
          tone="green"
        />
        <Metric
          label="Catégories parentes"
          value={String(parentCount)}
          detail="Niveaux principaux"
          icon={Layers}
          tone="violet"
        />
        <Metric
          label="Avec des articles"
          value={String(itemCategoryCount)}
          detail={`${items.length} articles dans la démo`}
          icon={Package}
          tone="amber"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border bg-muted/20 flex flex-col gap-3 border-b p-4 sm:flex-row">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">Rechercher une catégorie</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher une catégorie ou un code"
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none"
            />
          </label>
          <label className="sr-only" htmlFor="category-status">
            État
          </label>
          <select
            id="category-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
            className="border-border bg-background h-10 min-w-44 rounded-lg border px-3 text-sm"
          >
            <option value="all">Tous les états</option>
            <option value="active">Actives</option>
            <option value="inactive">Inactives</option>
          </select>
        </div>
        <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <FolderTree className="text-primary size-4" />
            <h2 className="font-semibold">Arbre des catégories</h2>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {visibleCategories.length} résultat{visibleCategories.length === 1 ? '' : 's'}
          </span>
        </div>
        {visibleCategories.length ? (
          <div className="space-y-5 p-4 sm:p-5">
            {(isSearching ? [null] : roots).map((root) => {
              const group = root
                ? [root, ...children.filter((child) => child.parentId === root.id)]
                : filtered;
              return (
                <section key={root?.id ?? 'search-results'} className="space-y-3">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {group.map((category) => (
                      <CategoryCard
                        key={category.id}
                        category={category}
                        parent={categories.find((item) => item.id === category.parentId)}
                        itemCount={items.filter((item) => item.categoryId === category.id).length}
                        childrenCount={
                          categories.filter((item) => item.parentId === category.id).length
                        }
                        onOpen={() => setSelected(category)}
                        onToggle={() => toggleActive(category.id)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <span className="bg-muted text-muted-foreground mx-auto inline-flex size-12 items-center justify-center rounded-xl">
              <FolderTree className="size-5" />
            </span>
            <h2 className="mt-4 font-semibold">Aucune catégorie trouvée</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Essayez un autre mot-clé ou créez une catégorie.
            </p>
            <Button className="mt-4 gap-2" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Créer une catégorie
            </Button>
          </div>
        )}
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Catégories de démonstration · visuels d’illustration issus d’Unsplash
      </p>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Créer une catégorie</DialogTitle>
            <DialogDescription>
              Les sous-catégories peuvent être rattachées à une catégorie parente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createCategory} className="space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              Nom
              <input
                name="name"
                required
                maxLength={100}
                placeholder="Ex. Produits laitiers"
                className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              Catégorie parente
              <select
                name="parentId"
                defaultValue=""
                className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
              >
                <option value="">Aucune · niveau principal</option>
                {categories
                  .filter((category) => category.isActive)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              Description
              <textarea
                name="description"
                maxLength={2000}
                rows={3}
                placeholder="À quoi correspond cette catégorie ?"
                className="border-border bg-background mt-1.5 w-full rounded-lg border px-3 py-2 font-normal"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Visuel de couverture
                <select
                  name="imageUrl"
                  defaultValue={demoCategoryImages.cattle}
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                >
                  <option value={demoCategoryImages.cattle}>Élevage</option>
                  <option value={demoCategoryImages.dairy}>Produits laitiers</option>
                  <option value={demoCategoryImages.coffee}>Café</option>
                  <option value={demoCategoryImages.honey}>Miel</option>
                  <option value={demoCategoryImages.pepper}>Épices</option>
                  <option value={demoCategoryImages.craft}>Artisanat</option>
                </select>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Icône
                <select
                  name="iconName"
                  defaultValue="Package"
                  className="border-border bg-background mt-1.5 h-10 w-full rounded-lg border px-3 font-normal"
                >
                  <option>Package</option>
                  <option>Wheat</option>
                  <option>Coffee</option>
                  <option>Milk</option>
                  <option>Leaf</option>
                  <option>ShoppingBasket</option>
                  <option>Truck</option>
                </select>
              </label>
            </div>
            <p className="bg-muted/50 text-muted-foreground rounded-lg p-3 text-xs">
              Le code technique sera généré à partir du nom. Ces changements sont conservés
              uniquement dans l’état de la démonstration.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="gap-2">
                <Plus className="size-4" />
                Créer la catégorie
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selected && (
            <CategoryDetail
              category={selected}
              parent={categories.find((category) => category.id === selected.parentId)}
              children={categories.filter((category) => category.parentId === selected.id)}
              items={items.filter((item) => item.categoryId === selected.id)}
              onClose={() => setSelected(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function CategoryCard({
  category,
  parent,
  itemCount,
  childrenCount,
  onOpen,
  onToggle,
}: {
  category: DemoMarketplaceCategory;
  parent?: DemoMarketplaceCategory;
  itemCount: number;
  childrenCount: number;
  onOpen: () => void;
  onToggle: () => void;
}) {
  return (
    <article className="border-border bg-card overflow-hidden rounded-xl border transition hover:-translate-y-0.5 hover:shadow-md">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <div className="bg-muted relative aspect-[16/8] overflow-hidden">
          <Image
            src={category.imageUrl}
            alt={`Visuel illustratif : ${category.name}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition duration-500 hover:scale-[1.03]"
          />
          <span className="bg-background/90 absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur">
            <FolderTree className="size-3" />
            {parent ? 'Sous-catégorie' : 'Catégorie principale'}
          </span>
          <span
            className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-medium ${category.isActive ? 'bg-emerald-600/90 text-white' : 'bg-muted/95 text-muted-foreground'}`}
          >
            {category.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-start gap-3">
            <span className="bg-primary/8 text-primary inline-flex size-10 shrink-0 items-center justify-center rounded-xl">
              <Tag className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-semibold">{category.name}</h3>
              <p className="text-muted-foreground mt-1 text-xs">
                {parent ? (
                  <span className="inline-flex items-center gap-1">
                    <span>{parent.name}</span>
                    <ChevronRight className="size-3" />
                    <span>{category.name}</span>
                  </span>
                ) : (
                  'Niveau principal'
                )}
              </p>
            </div>
          </div>
          <p className="text-muted-foreground line-clamp-2 min-h-10 text-sm leading-relaxed">
            {category.description || 'Aucune description.'}
          </p>
          <div className="border-border flex items-center justify-between border-t pt-3 text-xs">
            <span className="text-muted-foreground inline-flex items-center gap-1.5">
              <Package className="size-3.5" />
              {itemCount} article{itemCount === 1 ? '' : 's'}
            </span>
            <span className="text-muted-foreground inline-flex items-center gap-1.5">
              <FolderTree className="size-3.5" />
              {childrenCount} sous-catégorie{childrenCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </button>
      <div className="border-border bg-muted/15 flex items-center justify-between border-t px-4 py-2.5">
        <span className="text-muted-foreground font-mono text-[11px]">{category.code}</span>
        <button
          type="button"
          onClick={onToggle}
          className="text-primary text-xs font-medium hover:underline"
        >
          {category.isActive ? 'Désactiver' : 'Activer'}
        </button>
      </div>
    </article>
  );
}

function CategoryDetail({
  category,
  parent,
  children,
  items,
  onClose,
}: {
  category: DemoMarketplaceCategory;
  parent?: DemoMarketplaceCategory;
  children: DemoMarketplaceCategory[];
  items: typeof demoCatalogItems;
  onClose: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{category.name}</DialogTitle>
        <DialogDescription>
          {category.code} · {parent ? `Sous-catégorie de ${parent.name}` : 'Catégorie principale'}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.85fr)]">
        <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-xl">
          <Image
            src={category.imageUrl}
            alt={`Visuel illustratif : ${category.name}`}
            fill
            sizes="(max-width: 640px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-muted-foreground text-xs">Description</p>
            <p className="mt-1 text-sm leading-relaxed">
              {category.description || 'Aucune description.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <DetailField label="État" value={category.isActive ? 'Active' : 'Inactive'} />
            <DetailField label="Ordre d’affichage" value={String(category.sortOrder)} />
            <DetailField label="Icône" value={category.iconName} />
            <DetailField label="Articles directs" value={String(items.length)} />
          </div>
          {children.length > 0 && (
            <div>
              <p className="text-muted-foreground mb-2 text-xs font-medium">Sous-catégories</p>
              <div className="flex flex-wrap gap-1.5">
                {children.map((child) => (
                  <span key={child.id} className="bg-muted rounded-full px-2.5 py-1 text-xs">
                    {child.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <section className="border-border rounded-xl border">
        <div className="border-border border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Articles de cette catégorie</h3>
        </div>
        {items.length ? (
          <ul className="divide-border divide-y">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="truncate text-sm font-medium">{item.name}</span>
                <span className="whitespace-nowrap text-sm tabular-nums">
                  {new Intl.NumberFormat('fr-FR').format(item.unitPrice)} XAF
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground px-4 py-4 text-sm">
            Aucun article n’est encore associé.
          </p>
        )}
      </section>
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
