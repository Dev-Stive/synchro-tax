'use client';

/**
 * Page d'administration des définitions d'attributs partagées par scope.
 *
 * Le scope est l'unité de réutilisation : chaque type de produit d'un même
 * scope consomme le même catalogue de définitions, tandis que les valeurs
 * renseignées sur les articles restent organisationnelles.
 */

import { useMemo, useState } from 'react';
import { Add01Icon, Tag01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type {
  AttributeDefinitionResponse,
  CreateAttributeDefinitionRequest,
  ProductTypeResponseScope,
  UpdateAttributeDefinitionRequest,
} from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import { AttributeDefinitionDetails } from '@/features/marketplace/attributes/details';
import { AttributeDefinitionFormDialog } from '@/features/marketplace/attributes/form';
import {
  useCreateProductTypeAttributeDefinition,
  useDeleteProductTypeAttributeDefinition,
  usePlatformProductTypeAttributeDefinitions,
  useUpdateProductTypeAttributeDefinition,
} from '@/features/marketplace/hooks';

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

export interface AttributesListProps {
  /** Scope initial fourni par l'URL ou la valeur par défaut. */
  initialScope: ProductTypeResponseScope;
}

/**
 * Permet à l'administration de gérer le catalogue d'attributs par scope.
 *
 * @param props Scope initial dérivé de l'URL.
 * @returns Page filtrable avec création, édition et soft-disable.
 */
export function AttributesList({ initialScope }: AttributesListProps) {
  const t = useTranslations('marketplace.attributes');
  const productTypeT = useTranslations('marketplace.productTypes');
  const [scope, setScope] = useState<ProductTypeResponseScope>(initialScope);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AttributeDefinitionResponse | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [pendingDisable, setPendingDisable] = useState<AttributeDefinitionResponse | null>(null);

  const query = useMemo(
    () => ({
      limit: 100,
      ...(search.trim() ? { search: search.trim() } : {}),
    }),
    [search],
  );
  const activeDefinitions = usePlatformProductTypeAttributeDefinitions(scope, {
    ...query,
    isActive: 'true',
  });
  const inactiveDefinitions = usePlatformProductTypeAttributeDefinitions(scope, {
    ...query,
    isActive: 'false',
  });
  const createDefinition = useCreateProductTypeAttributeDefinition();
  const updateDefinition = useUpdateProductTypeAttributeDefinition();
  const disableDefinition = useDeleteProductTypeAttributeDefinition();

  const isPending = activeDefinitions.isPending || inactiveDefinitions.isPending;
  const isFetching = activeDefinitions.isFetching || inactiveDefinitions.isFetching;
  const error =
    activeDefinitions.error ??
    inactiveDefinitions.error ??
    createDefinition.error ??
    updateDefinition.error ??
    disableDefinition.error;
  const items = useMemo(
    () =>
      [...(activeDefinitions.data?.items ?? []), ...(inactiveDefinitions.data?.items ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      ),
    [activeDefinitions.data?.items, inactiveDefinitions.data?.items],
  );
  const isMutating =
    createDefinition.isPending || updateDefinition.isPending || disableDefinition.isPending;

  function openCreateForm() {
    setEditing(null);
    setFormKey((current) => current + 1);
    setDialogOpen(true);
  }

  function openEditForm(definition: AttributeDefinitionResponse) {
    setEditing(definition);
    setFormKey((current) => current + 1);
    setDialogOpen(true);
  }

  function createAttributeDefinition(body: CreateAttributeDefinitionRequest) {
    createDefinition.mutate(
      { productTypeScope: scope, body },
      { onSuccess: () => setDialogOpen(false) },
    );
  }

  function updateAttributeDefinition(body: UpdateAttributeDefinitionRequest) {
    if (!editing) return;
    updateDefinition.mutate(
      { productTypeScope: scope, id: editing.id, body },
      { onSuccess: () => setDialogOpen(false) },
    );
  }

  function toggleDefinition(definition: AttributeDefinitionResponse) {
    updateDefinition.mutate({
      productTypeScope: scope,
      id: definition.id,
      body: { isActive: !definition.isActive },
    });
  }

  return (
    <PageContainer size="wide">
      <PageHeader
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={Tag01Icon}
        title={t('page.title')}
        description={t('page.description')}
        badges={[{ label: t('page.globalBadge') }]}
      />

      <section className="border-border/70 bg-card/40 mb-5 flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="attribute-scope" className="text-sm font-medium">
              {t('filters.scope')}
            </label>
            <select
              id="attribute-scope"
              value={scope}
              onChange={(event) => {
                const nextScope = PRODUCT_TYPE_SCOPES.find(
                  (candidate) => candidate === event.currentTarget.value,
                );
                if (nextScope) setScope(nextScope);
              }}
              className="border-input bg-background ring-offset-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-sm focus-visible:outline-none focus-visible:ring-2"
            >
              {PRODUCT_TYPE_SCOPES.map((productScope) => (
                <option key={productScope} value={productScope}>
                  {productTypeT(`scopes.${productScope}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="attribute-search" className="text-sm font-medium">
              {t('filters.search')}
            </label>
            <Input
              id="attribute-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('filters.searchPlaceholder')}
            />
          </div>
        </div>
        <Button type="button" onClick={openCreateForm} className="min-h-10 shrink-0">
          <HugeiconsIcon icon={Add01Icon} className="size-4" aria-hidden />
          {t('actions.create')}
        </Button>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t('list.title')}</h2>
        {!isPending && !error && (
          <Badge variant="outline">{t('list.count', { count: items.length })}</Badge>
        )}
      </div>

      {error && (
        <ErrorState
          error={error}
          onRetry={() => {
            void activeDefinitions.refetch();
            void inactiveDefinitions.refetch();
          }}
          isPending={isFetching}
          retryLabel={t('actions.retry')}
          variant="inline"
        />
      )}
      {!error && isPending ? (
        <RouteLoadingState
          variant="centered"
          label={t('page.loading')}
          description={t('page.loadingDescription')}
        />
      ) : !error && items.length === 0 ? (
        <EmptyState
          icon={Tag01Icon}
          title={t(search.trim() ? 'empty.searchTitle' : 'empty.title')}
          description={t(search.trim() ? 'empty.searchDescription' : 'empty.description')}
        />
      ) : !error ? (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          {items.map((definition) => (
            <div key={definition.id} className="min-w-0 space-y-2">
              <AttributeDefinitionDetails
                definition={definition}
                onEdit={() => openEditForm(definition)}
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant={definition.isActive ? 'ghost' : 'outline'}
                  size="sm"
                  disabled={isMutating}
                  onClick={() =>
                    definition.isActive
                      ? setPendingDisable(definition)
                      : toggleDefinition(definition)
                  }
                >
                  {t(definition.isActive ? 'actions.disable' : 'actions.enable')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <AttributeDefinitionFormDialog
        key={formKey}
        scope={scope}
        definition={editing}
        open={dialogOpen}
        isPending={isMutating}
        error={createDefinition.error?.message ?? updateDefinition.error?.message}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        onCreate={createAttributeDefinition}
        onUpdate={updateAttributeDefinition}
      />
      <ConfirmDialog
        open={Boolean(pendingDisable)}
        onOpenChange={(open) => {
          if (!open) setPendingDisable(null);
        }}
        onConfirm={() => {
          if (!pendingDisable) return;
          disableDefinition.mutate(
            { productTypeScope: scope, id: pendingDisable.id },
            { onSuccess: () => setPendingDisable(null) },
          );
        }}
        isPending={disableDefinition.isPending}
        title={t('confirm.disableTitle')}
        description={t('confirm.disableDescription', {
          name: pendingDisable?.name ?? '',
        })}
        confirmLabel={t('actions.disable')}
        cancelLabel={t('actions.cancel')}
        variant="destructive"
      />
    </PageContainer>
  );
}
