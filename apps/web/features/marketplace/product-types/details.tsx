'use client';

/**
 * Fiche overlay du référentiel global d'un type de produit.
 *
 * La fiche administre les associations au catalogue partagé du scope et leurs
 * overrides propres au type.
 *
 * @remarks
 * Le composant est enregistré comme `Details` dans
 * `features/marketplace/overlay/registry.tsx`. Il reçoit le code via le
 * paramètre `id` de `ResourceDetailsProps`; aucune route de détail dédiée
 * n'est nécessaire.
 *
 * @see {@link ResourceDetailsProps}
 */

import {
  CheckmarkCircle02Icon,
  Delete01Icon,
  Edit01Icon,
  Tag01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { AttributeDefinitionResponse } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { CopyButton } from '@/components/common/copy-button';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DetailActionBar } from '@/components/common/detail-action-bar';
import { DetailField } from '@/components/common/detail-field';
import { DetailFieldSet } from '@/components/common/detail-fieldset';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { Icon } from '@/components/common/icon';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import type { ResourceDetailsProps } from '@/components/layout/resource-overlay';
import { Link } from '@/i18n/navigation';
import {
  useDeletePlatformProductTypeAttributeLink,
  useDeleteProductType,
  usePlatformProductTypeAttributeDefinitions,
  usePlatformProductTypeAttributeLinks,
  useSetPlatformProductTypeAttributeLink,
  useProductType,
  useUpdateProductType,
} from '@/features/marketplace/hooks';
import { adminPaths } from '@/lib/constants/routes';

/**
 * Présente le type et permet de gérer les définitions qui lui sont associées.
 *
 * @param props Contrat overlay : code stable dans `id` et fermeture via `onClose`.
 * @returns Fiche de type produit avec les contrôles d'association des attributs.
 */
export function ProductTypeDetails({ id: code, onClose, onEdit }: ResourceDetailsProps) {
  const t = useTranslations('marketplace.productTypes');
  const [isDisableDialogOpen, setDisableDialogOpen] = useState(false);
  const productTypeQuery = useProductType(code);
  const scope = productTypeQuery.data?.scope;
  const definitionsQuery = usePlatformProductTypeAttributeDefinitions(
    scope ?? '',
    { limit: 100 },
    { enabled: Boolean(scope) },
  );
  const linksQuery = usePlatformProductTypeAttributeLinks(code, {
    enabled: Boolean(scope),
  });
  const setLink = useSetPlatformProductTypeAttributeLink();
  const deleteLink = useDeletePlatformProductTypeAttributeLink();
  const disableProductType = useDeleteProductType();
  const updateProductType = useUpdateProductType();

  if (productTypeQuery.isPending) {
    return (
      <div className="p-3 md:p-4">
        <RouteLoadingState
          variant="centered"
          label={t('detail.loading')}
          description={t('detail.loadingDescription')}
        />
      </div>
    );
  }

  if (productTypeQuery.isError || !productTypeQuery.data) {
    return (
      <div className="p-3 md:p-4">
        <ErrorState
          error={productTypeQuery.error ?? new Error(t('detail.notFound'))}
          title={t('detail.notFound')}
          onRetry={() => void productTypeQuery.refetch()}
          isPending={productTypeQuery.isFetching}
          retryLabel={t('actions.retry')}
        />
      </div>
    );
  }

  const productType = productTypeQuery.data;
  const definitions = definitionsQuery.data?.items ?? [];
  const links = linksQuery.data?.items ?? [];
  const linkMutationPending = setLink.isPending || deleteLink.isPending;
  const statusMutationPending = disableProductType.isPending || updateProductType.isPending;
  const attributesAdminHref = `${adminPaths.adminMarketplaceAttributes}?scope=${encodeURIComponent(productType.scope)}`;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <header className="flex min-w-0 items-start gap-3">
        <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Icon name={productType.iconName ?? 'tag'} size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-foreground truncate text-lg font-semibold">{productType.label}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CopyButton
              value={productType.code}
              label={productType.code}
              variant="default"
              size="sm"
              className="h-7 max-w-full font-mono text-xs"
            />
            <Badge variant="outline">{t(`scopes.${productType.scope}`)}</Badge>
            <Badge variant={productType.isActive ? 'default' : 'secondary'}>
              {t(productType.isActive ? 'status.active' : 'status.inactive')}
            </Badge>
          </div>
        </div>
      </header>

      <DetailFieldSet title={t('detail.sections.identity')}>
        <dl className="space-y-4">
          <DetailField label={t('detail.fields.name')} value={productType.label} />
          <DetailField label={t('detail.fields.code')} value={productType.code} mono />
          <DetailField label={t('detail.fields.scope')} value={t(`scopes.${productType.scope}`)} />
          <DetailField label={t('detail.fields.sortOrder')} value={String(productType.sortOrder)} />
          <DetailField
            label={t('detail.fields.status')}
            value={t(productType.isActive ? 'status.active' : 'status.inactive')}
          />
        </dl>
      </DetailFieldSet>

      <section className="min-w-0 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold">{t('detail.attributesTitle')}</h3>
            <p className="text-muted-foreground mt-1 text-sm leading-5">
              {t('detail.attributesDescription')}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            render={<Link href={attributesAdminHref} />}
            className="shrink-0"
          >
            {t('detail.manageAttributes')}
          </Button>
        </div>

        {definitionsQuery.isPending || linksQuery.isPending ? (
          <RouteLoadingState
            variant="centered"
            label={t('detail.definitionsLoading')}
            description={t('detail.definitionsLoadingDescription')}
          />
        ) : definitionsQuery.isError || linksQuery.isError ? (
          <ErrorState
            error={definitionsQuery.error ?? linksQuery.error ?? new Error('Request failed')}
            onRetry={() => {
              void definitionsQuery.refetch();
              void linksQuery.refetch();
            }}
            isPending={definitionsQuery.isFetching || linksQuery.isFetching}
            retryLabel={t('actions.retry')}
            variant="inline"
          />
        ) : definitions.length === 0 ? (
          <EmptyState
            icon={Tag01Icon}
            title={t('detail.noDefinitionsTitle')}
            description={t('detail.noDefinitionsDescription')}
            variant="compact"
          />
        ) : (
          <div className="space-y-2">
            {definitions.map((definition: AttributeDefinitionResponse) => {
              const link = links.find((item) => item.attributeDefinitionId === definition.id);
              const required = link?.isRequiredOverride ?? definition.isRequired;
              return (
                <article
                  key={definition.id}
                  className="border-border/70 bg-card/40 flex min-w-0 flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-medium">{definition.name}</h4>
                    <code className="text-muted-foreground mt-1 block font-mono text-xs">
                      {definition.code}
                    </code>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{definition.valueType}</Badge>
                    <Badge variant={definition.isActive ? 'default' : 'secondary'}>
                      {t(definition.isActive ? 'status.active' : 'status.inactive')}
                    </Badge>
                    {link && <Badge variant="outline">{t('detail.linkedAttribute')}</Badge>}
                    {link && required && <Badge variant="secondary">{t('detail.required')}</Badge>}
                    {link && (
                      <>
                        <label className="sr-only" htmlFor={`required-${definition.id}`}>
                          {t('detail.requiredOverride')}
                        </label>
                        <select
                          id={`required-${definition.id}`}
                          value={
                            link.isRequiredOverride === null
                              ? 'inherit'
                              : link.isRequiredOverride
                                ? 'required'
                                : 'optional'
                          }
                          disabled={linkMutationPending}
                          className="border-input bg-background h-8 rounded-md border px-2 text-sm"
                          onChange={(event) => {
                            const value = event.target.value;
                            setLink.mutate({
                              productTypeCode: productType.code,
                              definitionId: definition.id,
                              body: {
                                isRequiredOverride:
                                  value === 'inherit' ? null : value === 'required',
                                sortOrder: link.sortOrder,
                              },
                            });
                          }}
                        >
                          <option value="inherit">{t('detail.inherit')}</option>
                          <option value="required">{t('detail.required')}</option>
                          <option value="optional">{t('detail.optional')}</option>
                        </select>
                        <label className="sr-only" htmlFor={`sort-${definition.id}`}>
                          {t('detail.sortOrderOverride')}
                        </label>
                        <input
                          key={`${definition.id}-${link.sortOrder}`}
                          id={`sort-${definition.id}`}
                          type="number"
                          min={0}
                          max={32767}
                          defaultValue={link.sortOrder}
                          disabled={linkMutationPending}
                          className="border-input bg-background h-8 w-20 rounded-md border px-2 text-sm"
                          onBlur={(event) => {
                            const rawSortOrder = event.currentTarget.value.trim();
                            if (!rawSortOrder) {
                              event.currentTarget.value = String(link.sortOrder);
                              return;
                            }
                            const sortOrder = Number(rawSortOrder);
                            if (
                              Number.isInteger(sortOrder) &&
                              sortOrder >= 0 &&
                              sortOrder <= 32767 &&
                              sortOrder !== link.sortOrder
                            ) {
                              setLink.mutate({
                                productTypeCode: productType.code,
                                definitionId: definition.id,
                                body: {
                                  isRequiredOverride: link.isRequiredOverride,
                                  sortOrder,
                                },
                              });
                            } else if (sortOrder !== link.sortOrder) {
                              event.currentTarget.value = String(link.sortOrder);
                            }
                          }}
                        />
                      </>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={link ? 'outline' : 'default'}
                      disabled={(!link && !definition.isActive) || linkMutationPending}
                      onClick={() => {
                        if (link) {
                          deleteLink.mutate({
                            productTypeCode: productType.code,
                            definitionId: definition.id,
                          });
                        } else {
                          setLink.mutate({
                            productTypeCode: productType.code,
                            definitionId: definition.id,
                            body: {},
                          });
                        }
                      }}
                    >
                      {link ? t('detail.unlinkAttribute') : t('detail.linkAttribute')}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {(setLink.isError || deleteLink.isError) && (
          <p role="alert" className="text-destructive text-sm">
            {(setLink.error ?? deleteLink.error)?.message}
          </p>
        )}
      </section>

      <DetailActionBar>
        {onEdit && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onEdit()}
            className="h-10 gap-2 px-4"
          >
            <HugeiconsIcon icon={Edit01Icon} className="size-4" aria-hidden="true" />
            {t('actions.edit')}
          </Button>
        )}
        {productType.isActive ? (
          <Button
            type="button"
            variant="destructive"
            onClick={() => setDisableDialogOpen(true)}
            disabled={statusMutationPending}
            className="h-10 gap-2 px-4"
          >
            <HugeiconsIcon icon={Delete01Icon} className="size-4" aria-hidden="true" />
            {t('actions.disable')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              updateProductType.mutate({
                code: productType.code,
                body: { isActive: true },
              })
            }
            disabled={statusMutationPending}
            className="h-10 gap-2 px-4"
          >
            <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4" aria-hidden="true" />
            {t('actions.enable')}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} className="h-10 gap-2 px-4">
          {t('actions.close')}
        </Button>
      </DetailActionBar>
      {updateProductType.isError && (
        <p role="alert" className="text-destructive text-sm">
          {updateProductType.error.message}
        </p>
      )}
      <ConfirmDialog
        open={isDisableDialogOpen}
        onOpenChange={setDisableDialogOpen}
        onConfirm={() =>
          disableProductType.mutate(productType.code, {
            onSuccess: () => {
              setDisableDialogOpen(false);
              onClose();
            },
          })
        }
        isPending={disableProductType.isPending}
        title={t('typeConfirm.disableTitle')}
        description={t('typeConfirm.disableDescription', {
          name: productType.label,
        })}
        confirmLabel={t('actions.disable')}
        cancelLabel={t('actions.cancel')}
        variant="destructive"
      >
        {disableProductType.isError && (
          <p role="alert" className="text-destructive text-sm">
            {disableProductType.error.message}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
