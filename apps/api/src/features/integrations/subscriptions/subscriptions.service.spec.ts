/**
 * Vérifie la portée tenant et les réponses non révélatrices du service.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import { ListOrganizationSubscriptionsQuerySchema } from './subscriptions.dto';
import {
  IntegrationSubscriptionsRepository,
  type IntegrationSubscriptionRow,
} from './subscriptions.repository';
import { IntegrationSubscriptionsService } from './subscriptions.service';
import { IntegrationSubscriptionLifecycleUseCase } from './subscriptions-lifecycle.use-case';

const organizationId = 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb';
const context: RequestContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: [organizationId],
  organizationId,
  permissions: new Set(['integrations.manage']),
  user: null,
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: '5ff79a56-0e22-4aeb-aac6-d6556e796cbc',
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};

const subscription = {
  id: 'be977535-5957-40ba-9f52-2b4d7f0a3ff3',
  organizationId,
} as IntegrationSubscriptionRow;

/** Construit le service avec un dépôt dont les appels peuvent être inspectés. */
function createService() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new IntegrationSubscriptionsRepository(runner);
  const lifecycle = {
    create: vi.fn(),
    update: vi.fn(),
    cancel: vi.fn(),
    startCheckout: vi.fn(),
  } as unknown as IntegrationSubscriptionLifecycleUseCase;
  return {
    repository,
    lifecycle,
    service: new IntegrationSubscriptionsService(repository, lifecycle),
  };
}

describe('IntegrationSubscriptionsService', () => {
  /** Le tenant est pris depuis la session et passé séparément au dépôt. */
  it('scope la liste organisationnelle avec l’identifiant du contexte', async () => {
    const { repository, service } = createService();
    const query = ListOrganizationSubscriptionsQuerySchema.parse({});
    const list = vi
      .spyOn(repository, 'listOrganization')
      .mockResolvedValue({ rows: [subscription], nextCursor: null });

    await expect(service.listOrganization(context, query)).resolves.toEqual({
      items: [subscription],
      nextCursor: null,
    });
    expect(list).toHaveBeenCalledWith(context, organizationId, query);
  });

  /** Une absence de tenant est un refus explicite et ne déclenche aucun dépôt. */
  it('refuse la liste tenant sans organisation active', async () => {
    const { repository, service } = createService();
    const list = vi.spyOn(repository, 'listOrganization');
    const noOrganization = { ...context, organizationId: null };

    await expect(
      service.listOrganization(
        noOrganization,
        ListOrganizationSubscriptionsQuerySchema.parse({}),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(list).not.toHaveBeenCalled();
  });

  /** Le détail absent ou inter-tenant est toujours présenté comme un 404. */
  it('renvoie 404 pour un détail absent dans les deux portées', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findOrganizationById').mockResolvedValue(null);
    vi.spyOn(repository, 'findPlatformById').mockResolvedValue(null);

    await expect(
      service.findOrganizationById(context, subscription.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.findPlatformById(context, subscription.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
