/**
 * Tests SQL ciblés du dépôt fournisseur.
 *
 * Un client transactionnel simulé permet de vérifier les projections,
 * paramètres, filtres keyset, colonnes écrites et traductions des conflits
 * sans requête réelle ni secret de connexion.
 */
import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { encodeCursor } from '../../../common/pagination/cursor';
import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import { CreateProviderSchema } from './providers.dto';
import type { ProviderRow } from './providers.repository';
import { ProvidersRepository } from './providers.repository';

/** Contexte plateforme associé à chaque transaction simulée. */
const context: TenantContext = { userId: 'user-id', organizationIds: [] };

/** Construit le dépôt autour d’un client SQL contrôlé par le test. */
function createRepository(
  initialRows: ProviderRow[] = [],
  initialRowCount = initialRows.length,
) {
  let rows = initialRows;
  let rowCount = initialRowCount;
  let failure: unknown;
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => {
    if (failure) throw failure;
    return { rows, rowCount };
  });
  const transactionRunner = {
    run: async (
      _ctx: TenantContext,
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;
  const repository = new ProvidersRepository(transactionRunner);
  return {
    repository,
    query,
    setRows(value: ProviderRow[]) {
      rows = value;
      rowCount = value.length;
    },
    setFailure(value: unknown) {
      failure = value;
    },
    setRowCount(value: number) {
      rowCount = value;
    },
  };
}

/** Ligne complète pour vérifier les projections et la pagination keyset. */
const provider: ProviderRow = {
  id: '7d521471-34ae-43bf-8ccf-2ad0d8459084',
  code: 'tax_portal_cm',
  name: 'Tax Portal',
  kind: 'tax_administration',
  countryCodes: ['CM'],
  apiAvailability: 'unknown',
  docsUrl: null,
  portalUrl: null,
  evidenceNote: 'API availability is not known.',
  evidenceUrls: [],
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

describe('ProvidersRepository', () => {
  /** Utilise une projection explicite et lie l’identifiant comme paramètre. */
  it('finds one provider without selecting unapproved columns', async () => {
    const harness = createRepository([provider]);

    await expect(
      harness.repository.findById(context, provider.id),
    ).resolves.toBe(provider);
    expect(harness.query.mock.calls[0][0]).toContain(
      'FROM integration_providers',
    );
    expect(harness.query.mock.calls[0][0]).not.toContain('SELECT *');
    expect(harness.query.mock.calls[0][1]).toEqual([provider.id]);
  });

  /** Applique les filtres SQL et le curseur composite sans interpoler les valeurs. */
  it('lists filtered providers with keyset pagination and prepared values', async () => {
    const second = { ...provider, id: 'b6bef71e-34ae-43bf-8ccf-2ad0d8459084' };
    const harness = createRepository([provider, second]);
    const cursor = encodeCursor({
      createdAt: provider.createdAt,
      id: provider.id,
    });

    const result = await harness.repository.list(context, {
      limit: 1,
      cursor,
      q: "tax%' OR true --",
      kind: 'tax_administration',
      apiAvailability: 'unknown',
      isPublic: 'false',
      isFeatured: undefined,
    });

    expect(result.rows).toEqual([provider]);
    expect(result.nextCursor).toBeTruthy();
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('ORDER BY created_at DESC, id DESC');
    expect(sql).toContain('(created_at, id) < ($5, $6)');
    expect(sql).not.toContain("tax%' OR true --");
    expect(params).toEqual([
      "%tax\\%' OR true --%",
      'tax_administration',
      'unknown',
      false,
      provider.createdAt,
      provider.id,
      2,
    ]);
  });

  /** N’écrit que les colonnes autorisées et lie la valeur du patch. */
  it('updates whitelisted fields with parameterized values', async () => {
    const harness = createRepository([provider]);
    const updated = { ...provider, name: "Safe'; SELECT 1; --" };
    harness.setRows([updated]);

    await harness.repository.update(context, provider.id, {
      name: updated.name,
    });

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('name = $1');
    expect(sql).not.toContain(updated.name);
    expect(params).toEqual([updated.name, provider.id]);
  });

  /** Retourne une erreur de validation plutôt qu’une instruction SET vide. */
  it('rejects an empty update when called below the Zod boundary', async () => {
    const harness = createRepository();

    await expect(
      harness.repository.update(context, provider.id, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Crée les champs mutables et laisse les métadonnées gérées par la base. */
  it('inserts a validated provider with bound values and an explicit return projection', async () => {
    const harness = createRepository([provider]);
    const dto = CreateProviderSchema.parse({
      code: 'tax_portal_cm',
      name: 'Tax Portal',
      kind: 'tax_administration',
      evidenceNote: 'API availability is not known.',
      verifiedOn: '2026-01-15',
    });

    await expect(harness.repository.create(context, dto)).resolves.toBe(
      provider,
    );

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO integration_providers');
    expect(sql).toContain('RETURNING');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([
      dto.code,
      dto.name,
      dto.kind,
      [],
      dto.apiAvailability,
      null,
      null,
      dto.evidenceNote,
      [],
      dto.verifiedOn,
      null,
      null,
      null,
      null,
      null,
      null,
      false,
      false,
      0,
    ]);
  });

  /** Laisse les FK protéger les dépendances et retourne un conflit sans détail SQL. */
  it('translates dependent provider deletion into a safe 409', async () => {
    const harness = createRepository();
    harness.setFailure(
      Object.assign(new Error('sensitive SQL diagnostics'), { code: '23503' }),
    );

    await expect(
      harness.repository.delete(context, provider.id),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      status: 409,
      response: expect.objectContaining({
        code: 'integrations.provider_in_use',
        detail: expect.not.stringContaining('sensitive SQL'),
      }),
    });
    expect(harness.query.mock.calls[0][1]).toEqual([provider.id]);
  });

  /** Renvoie `false` pour un identifiant absent afin que le service réponde 404. */
  it('reports absent provider rows on delete without weakening FK checks', async () => {
    const harness = createRepository([], 0);

    await expect(harness.repository.delete(context, provider.id)).resolves.toBe(
      false,
    );
    expect(harness.query.mock.calls[0][0]).toMatch(
      /DELETE FROM integration_providers WHERE id = \$1/,
    );
  });
});
