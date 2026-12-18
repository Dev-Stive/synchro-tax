/**
 * Tests unitaires des invariants métier et du cycle Vault des connexions.
 *
 * Le dépôt SQL et le résolveur Vault sont espionnés; aucun accès réseau,
 * secret réel ou base de données n'est utilisé.
 */
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { SecretResolver } from '../../../common/secrets/secret-resolver';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateConnectionSchema,
  ListConnectionsQuerySchema,
  UpdateConnectionSchema,
} from './connections.dto';
import {
  ConnectionsRepository,
  type ConnectionRecord,
} from './connections.repository';
import { ConnectionsService } from './connections.service';

/** Contexte authentifié de plateforme transmis au dépôt et au coffre. */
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

/** Enregistrement interne complet utilisé par les cas de test. */
const record: ConnectionRecord = {
  id: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
  providerId: 'ad0c5d42-ecaf-4f16-95f8-7708ee6f0175',
  code: 'dgi-cm-production',
  kind: 'tax_administration',
  environment: 'production',
  label: 'DGI Cameroon production',
  isEnabled: false,
  isPrimary: false,
  baseUrl: 'https://api.example.test/v1',
  secretReference: 'vault://d6e2e8a4-7423-4ad0-8e80-c377ffec001f',
  accessConfirmed: false,
  evidenceReference: null,
  countryCode: 'CM',
  secretRotatedAt: '2026-09-10T08:30:00.000000Z',
  secretExpiresAt: null,
  sortOrder: 0,
  createdAt: '2026-09-10T08:30:00.000000Z',
  updatedAt: '2026-09-10T08:30:00.000000Z',
};

/** Construit un service branché sur des dépendances remplaçables. */
function createService() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new ConnectionsRepository(runner);
  const storeSecret = vi.fn(
    async () => 'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
  );
  const resolveSecret = vi.fn(async () => 'credential-plaintext');
  const deleteSecret = vi.fn(async () => undefined);
  const secrets: SecretResolver = {
    store: storeSecret,
    resolve: resolveSecret,
    delete: deleteSecret,
  };
  const service = new ConnectionsService(repository, secrets);
  return { repository, service, storeSecret, resolveSecret, deleteSecret };
}

describe('ConnectionsService', () => {
  /** Adapte les pages du dépôt sans exposer de référence Vault. */
  it('maps connection rows into a public page without secret references', async () => {
    const { repository, service } = createService();
    const query = ListConnectionsQuerySchema.parse({ limit: '1' });
    const list = vi
      .spyOn(repository, 'list')
      .mockResolvedValue({ rows: [record], nextCursor: 'opaque-cursor' });

    const result = await service.list(context, query);

    expect(result).toEqual({
      items: [
        expect.objectContaining({
          id: record.id,
          hasSecret: true,
        }),
      ],
      nextCursor: 'opaque-cursor',
    });
    expect(result.items[0]).not.toHaveProperty('secretReference');
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Évite un succès vide lorsque le fournisseur de la route n'existe pas. */
  it('returns 404 before listing a nonexistent provider', async () => {
    const { repository, service } = createService();
    const exists = vi
      .spyOn(repository, 'providerExists')
      .mockResolvedValue(false);
    const list = vi.spyOn(repository, 'list');

    await expect(
      service.listForProvider(
        context,
        record.providerId!,
        ListConnectionsQuerySchema.parse({}),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(exists).toHaveBeenCalledWith(context, record.providerId);
    expect(list).not.toHaveBeenCalled();
  });

  /** Stocke le secret avant SQL et ne laisse passer que la référence opaque. */
  it('creates a connection with a Vault reference and returns only hasSecret', async () => {
    const { repository, service, storeSecret } = createService();
    vi.spyOn(repository, 'providerExists').mockResolvedValue(true);
    const create = vi.spyOn(repository, 'create').mockResolvedValue({
      ...record,
      secretReference: 'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
    });
    const dto = CreateConnectionSchema.parse({
      code: 'dgi-cm-production',
      kind: 'tax_administration',
      environment: 'production',
      label: 'DGI Cameroon production',
      secret: 'credential-plaintext',
      accessConfirmed: true,
      isEnabled: true,
      evidenceReference: 'ticket-ops-2026-041',
    });

    const response = await service.create(context, record.providerId!, dto);

    expect(storeSecret).toHaveBeenCalledWith(
      'credential-plaintext',
      'Integration connection dgi-cm-production',
      `Credential for provider ${record.providerId} in production.`,
    );
    expect(create).toHaveBeenCalledWith(
      context,
      record.providerId,
      expect.not.objectContaining({ secret: 'credential-plaintext' }),
      expect.objectContaining({
        reference: 'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
      }),
    );
    expect(response).toHaveProperty('hasSecret', true);
    expect(response).not.toHaveProperty('secretReference');
    expect(JSON.stringify(response)).not.toContain('credential-plaintext');
  });

  /** Refuse l'activation production avant toute écriture si la preuve manque. */
  it('rejects production activation without merged proof before updating', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(record);
    const update = vi.spyOn(repository, 'update');
    const dto = UpdateConnectionSchema.parse({ isEnabled: true });

    await expect(
      service.update(context, record.providerId!, record.id, dto),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  /** Remplace un credential en Vault et nettoie l'ancien après la persistance. */
  it('rotates a secret without sending plaintext to the repository', async () => {
    const { repository, service, deleteSecret } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(record);
    const update = vi.spyOn(repository, 'update').mockResolvedValue({
      ...record,
      secretReference: 'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
    });
    const dto = UpdateConnectionSchema.parse({ secret: 'new-credential' });

    const response = await service.update(
      context,
      record.providerId!,
      record.id,
      dto,
    );

    expect(update).toHaveBeenCalledWith(
      context,
      record.providerId,
      record.id,
      {},
      expect.objectContaining({
        reference: 'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
      }),
    );
    expect(deleteSecret).toHaveBeenCalledWith(record.secretReference);
    expect(response).not.toHaveProperty('secretReference');
    expect(JSON.stringify(response)).not.toContain('new-credential');
  });

  /** Révoque Vault uniquement après désactivation et efface la référence DB. */
  it('removes a secret from a disabled connection', async () => {
    const { repository, service, resolveSecret, deleteSecret } =
      createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(record);
    const clearSecret = vi
      .spyOn(repository, 'clearSecret')
      .mockResolvedValue({ ...record, secretReference: null });

    await expect(
      service.removeSecret(context, record.providerId!, record.id),
    ).resolves.toBeUndefined();

    expect(resolveSecret).toHaveBeenCalledWith(record.secretReference);
    expect(deleteSecret).toHaveBeenCalledWith(record.secretReference);
    expect(clearSecret).toHaveBeenCalledWith(
      context,
      record.providerId,
      record.id,
      record.secretReference,
    );
  });

  /** Refuse toute révocation pendant que le moteur peut utiliser la connexion. */
  it('does not resolve or delete a secret while the connection is enabled', async () => {
    const { repository, service, resolveSecret, deleteSecret } =
      createService();
    vi.spyOn(repository, 'findById').mockResolvedValue({
      ...record,
      isEnabled: true,
    });

    await expect(
      service.removeSecret(context, record.providerId!, record.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(resolveSecret).not.toHaveBeenCalled();
    expect(deleteSecret).not.toHaveBeenCalled();
  });

  /** Réécrit le secret si l'effacement SQL échoue après sa suppression Vault. */
  it('restores a deleted Vault secret when the database clear fails', async () => {
    const { repository, service, storeSecret } = createService();
    const findById = vi.spyOn(repository, 'findById').mockResolvedValue(record);
    const databaseError = new Error('database unavailable');
    vi.spyOn(repository, 'clearSecret').mockRejectedValue(databaseError);
    const restoreSecret = vi
      .spyOn(repository, 'restoreSecret')
      .mockResolvedValue(true);

    await expect(
      service.removeSecret(context, record.providerId!, record.id),
    ).rejects.toBe(databaseError);

    expect(findById).toHaveBeenCalledTimes(2);
    expect(storeSecret).toHaveBeenCalledWith(
      'credential-plaintext',
      `Integration connection ${record.code}`,
      `Credential for provider ${record.providerId} in production.`,
    );
    expect(restoreSecret).toHaveBeenCalledWith(
      context,
      record.providerId,
      record.id,
      record.secretReference,
      'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
      expect.any(String),
    );
  });

  /** N'autorise la suppression que si le secret a été révoqué explicitement. */
  it('rejects deleting a connection while it still has a Vault secret', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(record);
    const remove = vi.spyOn(repository, 'delete');

    await expect(
      service.delete(context, record.providerId!, record.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(remove).not.toHaveBeenCalled();
  });
});
