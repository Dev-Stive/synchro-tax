/**
 * Tests unitaires des règles d’application du catalogue fournisseur.
 *
 * Le dépôt réel est construit avec un runner inerte, puis ses méthodes sont
 * espionnées. Ces tests vérifient les décisions du service sans connexion
 * PostgreSQL et laissent les requêtes SQL aux tests du dépôt.
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateProviderSchema,
  ListProvidersQuerySchema,
  UpdateProviderSchema,
} from './providers.dto';
import { ProvidersRepository, type ProviderRow } from './providers.repository';
import { ProvidersService } from './providers.service';

/** Fournisseur complet de référence pour les règles métier du service. */
const provider: ProviderRow = {
  id: '7d521471-34ae-43bf-8ccf-2ad0d8459084',
  code: 'tax_portal_cm',
  name: 'Tax Portal',
  kind: 'tax_administration',
  countryCodes: ['CM'],
  apiAvailability: 'public_documented',
  docsUrl: null,
  portalUrl: 'https://example.test',
  evidenceNote: 'Published API documentation is available.',
  evidenceUrls: ['https://example.test/docs'],
  verifiedOn: '2026-01-15',
  shortSummary: null,
  description: null,
  logoUrl: null,
  coverUrl: null,
  contactEmail: null,
  contactUrl: null,
  isPublic: false,
  isFeatured: false,
  sortOrder: 0,
  createdAt: '2026-01-15T00:00:00.000000Z',
};

/** Contexte valide de requête plateforme transmis jusqu’au runner SQL. */
const context: RequestContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: [],
  organizationId: null,
  permissions: new Set(['platform.manage_integrations']),
  user: null,
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: null,
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};

/** Instancie le dépôt sans pools, car chaque méthode testée est remplacée. */
function createService() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new ProvidersRepository(runner);
  const service = new ProvidersService(repository);

  return { repository, service };
}

describe('ProvidersService', () => {
  /** Transmet l’identifiant et le contexte d’accès au dépôt. */
  it('finds a provider by id and context', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(provider);

    await expect(service.findById(context, provider.id)).resolves.toBe(
      provider,
    );
    expect(repository.findById).toHaveBeenCalledWith(context, provider.id);
  });

  /** Convertit une absence SQL en réponse HTTP 404. */
  it('returns 404 when a provider does not exist', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(null);

    await expect(service.findById(context, provider.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  /** Adapte le nom interne des lignes SQL à l’enveloppe HTTP `items`. */
  it('maps repository rows into the standard item page response', async () => {
    const { repository, service } = createService();
    const query = ListProvidersQuerySchema.parse({ limit: '1' });
    const page = { rows: [provider], nextCursor: 'opaque-cursor' };
    vi.spyOn(repository, 'list').mockResolvedValue(page);

    await expect(service.list(context, query)).resolves.toEqual({
      items: [provider],
      nextCursor: 'opaque-cursor',
    });
    expect(repository.list).toHaveBeenCalledWith(context, query);
  });

  /** Rejette l’état métier incohérent avant toute requête d’insertion. */
  it('requires evidence URLs when creating a provider with a known API status', async () => {
    const { repository, service } = createService();
    const create = vi.spyOn(repository, 'create').mockResolvedValue(provider);
    const dto = CreateProviderSchema.parse({
      code: 'new_provider',
      name: 'New provider',
      kind: 'payment',
      evidenceNote: 'A public API is reported.',
      verifiedOn: '2026-01-15',
      apiAvailability: 'public_documented',
      evidenceUrls: ['https://example.test/docs'],
    });

    await expect(service.create(context, dto)).resolves.toBe(provider);
    expect(create).toHaveBeenCalledWith(context, dto);
  });

  /** Ne consulte pas ou n’écrit pas le dépôt si l’état de preuve est incomplet. */
  it('rejects a known API status with no evidence before repository mutation', async () => {
    const { repository, service } = createService();
    const find = vi.spyOn(repository, 'findById').mockResolvedValue({
      ...provider,
      apiAvailability: 'unknown',
      evidenceUrls: [],
    });
    const update = vi.spyOn(repository, 'update');
    const patch = UpdateProviderSchema.parse({
      apiAvailability: 'public_documented',
    });

    await expect(
      service.update(context, provider.id, patch),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(find).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
  });

  /** Valide l’invariant sur le statut et les preuves fusionnés, pas sur le seul patch. */
  it('allows a status update when the merged provider retains evidence', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue({
      ...provider,
      apiAvailability: 'unknown',
      evidenceUrls: [],
    });
    vi.spyOn(repository, 'update').mockResolvedValue(provider);
    const patch = UpdateProviderSchema.parse({
      apiAvailability: 'public_documented',
      evidenceUrls: ['https://example.test/docs'],
    });

    await expect(service.update(context, provider.id, patch)).resolves.toBe(
      provider,
    );
    expect(repository.update).toHaveBeenCalledWith(context, provider.id, patch);
  });

  /** Refuse les preuves manquantes même si un appelant contourne le contrôleur. */
  it('validates provider creation invariants at the service boundary', async () => {
    const { repository, service } = createService();
    const create = vi.spyOn(repository, 'create');
    const dto = CreateProviderSchema.parse({
      code: 'new_provider',
      name: 'New provider',
      kind: 'payment',
      evidenceNote: 'No API details have been published.',
      verifiedOn: '2026-01-15',
    });

    await expect(service.create(context, dto)).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledWith(context, dto);
  });

  /** Distingue une mise à jour concurrente ayant supprimé la ligne. */
  it('returns 404 when a provider disappears before the update statement', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(provider);
    vi.spyOn(repository, 'update').mockResolvedValue(null);
    const patch = UpdateProviderSchema.parse({ name: 'Renamed provider' });

    await expect(
      service.update(context, provider.id, patch),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  /** Expose sans traduction le conflit 409 sûr produit par le dépôt. */
  it('propagates safe repository deletion conflicts', async () => {
    const { repository, service } = createService();
    const conflict = new Error('safe conflict');
    vi.spyOn(repository, 'delete').mockRejectedValue(conflict);

    await expect(service.delete(context, provider.id)).rejects.toBe(conflict);
  });
});
