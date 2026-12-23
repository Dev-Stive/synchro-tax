/**
 * Tests SQL du dépôt de routes.
 *
 * Un exécuteur tenant simulé capture les requêtes et paramètres sans connexion
 * PostgreSQL réelle.
 */
import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateOrganizationIntegrationRouteSchema,
  CreatePlatformIntegrationRouteSchema,
  ListOrganizationIntegrationRoutesQuerySchema,
  ListPlatformIntegrationRoutesQuerySchema,
  UpdateOrganizationIntegrationRouteSchema,
} from './routes.dto';
import {
  IntegrationRoutesRepository,
  type IntegrationRouteRow,
} from './routes.repository';

/** Contexte plateforme transmis au runner SQL de test. */
const context: TenantContext = { userId: 'user-id', organizationIds: [] };
/** UUID de l’organisation active établi par les guards d’authentification. */
const organizationId = 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb';

/** Projection représentative d’une route organisationnelle. */
const route: IntegrationRouteRow = {
  id: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  capabilityCode: 'payment.collect',
  routeScope: 'organization',
  countryCode: null,
  priority: 10,
  capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  fallbackKind: null,
  isEnabled: true,
};

/** Construit un dépôt dont les résultats SQL sont contrôlés par les tests. */
function createRepository(initialRows: IntegrationRouteRow[] = []) {
  let rows: unknown[] = initialRows;
  let rowCount = initialRows.length;
  let failure: unknown;
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => {
    if (failure) throw failure;
    return { rows, rowCount };
  });
  const runner = {
    run: async (
      _ctx: TenantContext,
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;

  return {
    repository: new IntegrationRoutesRepository(runner),
    query,
    setRows(nextRows: IntegrationRouteRow[], nextRowCount = nextRows.length) {
      rows = nextRows;
      rowCount = nextRowCount;
    },
    setFailure(error: unknown) {
      failure = error;
    },
  };
}

describe('IntegrationRoutesRepository', () => {
  /** Limite toute lecture organisationnelle au tenant choisi côté serveur. */
  it('lie l’organisation active dans les filtres de lecture organisationnelle', async () => {
    const harness = createRepository([route]);
    const query = ListOrganizationIntegrationRoutesQuerySchema.parse({
      capabilityCode: route.capabilityCode,
      isEnabled: 'true',
    });

    await expect(
      harness.repository.listOrganization(context, organizationId, query),
    ).resolves.toMatchObject({ rows: [route], nextCursor: null });
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('organization_id = $1');
    expect(sql).toContain("route_scope = 'organization'");
    expect(sql).toContain('capability_code = $2');
    expect(sql).toContain('is_enabled = $3');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([organizationId, route.capabilityCode, true, 51]);
  });

  /** Pagine sur UUID sans utiliser de colonne temporelle absente du schéma. */
  it('pagine les routes plateforme avec curseur UUID et filtres paramétrés', async () => {
    const second = { ...route, id: 'a6f4a16d-f7df-48ef-a3a1-a62903ebda21' };
    const cursor = Buffer.from(
      JSON.stringify({ id: route.id }),
      'utf8',
    ).toString('base64url');
    const platformRoute = { ...route, routeScope: 'platform' as const };
    const secondPlatformRoute = {
      ...second,
      routeScope: 'country' as const,
      countryCode: 'CM',
    };
    const harness = createRepository([platformRoute, secondPlatformRoute]);
    const query = ListPlatformIntegrationRoutesQuerySchema.parse({
      cursor,
      routeScope: 'country',
      countryCode: 'CM',
      isEnabled: 'false',
      limit: '1',
    });

    const page = await harness.repository.listPlatform(context, query);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain("route_scope IN ('platform', 'country')");
    expect(sql).toContain('route_scope = $1');
    expect(sql).toContain('country_code = $2::char(2)');
    expect(sql).toContain('is_enabled = $3');
    expect(sql).toContain('id < $4::uuid');
    expect(sql).toContain('ORDER BY id DESC');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual(['country', 'CM', false, route.id, 2]);
    expect(page.rows).toHaveLength(1);
    expect(page.nextCursor).toBe(
      Buffer.from(JSON.stringify({ id: platformRoute.id }), 'utf8').toString(
        'base64url',
      ),
    );
  });

  /** Rejette un curseur mal formé avant toute exécution SQL. */
  it('refuse un curseur invalide sans interroger la base', async () => {
    const harness = createRepository();
    const query = ListPlatformIntegrationRoutesQuerySchema.parse({
      cursor: 'curseur-invalide',
    });

    await expect(
      harness.repository.listPlatform(context, query),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Insère les routes organisationnelles avec la propriété serveur, pas le corps client. */
  it('lie la propriété organisationnelle séparément du corps validé', async () => {
    const harness = createRepository([route]);
    const dto = CreateOrganizationIntegrationRouteSchema.parse({
      capabilityCode: route.capabilityCode,
      priority: route.priority,
      capabilityId: route.capabilityId,
    });

    await harness.repository.createOrganization(context, organizationId, dto);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('route_scope');
    expect(sql).toContain("'organization'");
    expect(sql).toContain('organization_id');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([
      dto.capabilityCode,
      organizationId,
      dto.priority,
      dto.capabilityId,
      null,
      true,
    ]);
  });

  /** Conserve des paramètres séparés pour les valeurs, le tenant et l’identifiant. */
  it('modifie uniquement la route organisationnelle ciblée avec des valeurs liées', async () => {
    const updated = { ...route, priority: 15 };
    const harness = createRepository([updated]);
    const dto = UpdateOrganizationIntegrationRouteSchema.parse({
      priority: 15,
    });

    await harness.repository.updateOrganization(
      context,
      organizationId,
      route.id,
      dto,
    );
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('SET priority = $1');
    expect(sql).toContain('WHERE id = $3');
    expect(sql).toContain('organization_id = $2::uuid');
    expect(sql).toContain("route_scope = 'organization'");
    expect(params).toEqual([15, organizationId, route.id]);
  });

  /** Convertit les contraintes connues sans révéler le message du pilote. */
  it('traduit les conflits uniques et références invalides sans détail SQL', async () => {
    const duplicate = createRepository();
    duplicate.setFailure({ code: '23505', message: 'sensitive SQL detail' });
    const createDto = CreatePlatformIntegrationRouteSchema.parse({
      capabilityCode: 'payment.collect',
      priority: 10,
      routeScope: 'platform',
      capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
    });

    await expect(
      duplicate.repository.createPlatform(context, createDto),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      duplicate.repository.createPlatform(context, createDto),
    ).rejects.toMatchObject({
      response: {
        type: 'https://guc.cm/errors/integration-route-priority-conflict',
      },
    });

    const invalidReference = createRepository();
    invalidReference.setFailure({
      code: '23503',
      message: 'private SQL detail',
    });
    await expect(
      invalidReference.repository.createPlatform(context, createDto),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  /** Traduit une clé étrangère bloquante en conflit explicite et sûr. */
  it('refuse une suppression référencée avec un conflit explicite', async () => {
    const harness = createRepository();
    harness.setFailure({ code: '23503', message: 'détail SQL privé' });

    await expect(
      harness.repository.deletePlatform(context, route.id),
    ).rejects.toMatchObject({
      response: {
        type: 'https://guc.cm/errors/integration-route-in-use',
      },
    });
  });
});
