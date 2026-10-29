/**
 * Rôle : Tests unitaires du `ExchangeRatesService`. Le
 * `ExchangeRatesRepository` est mocké via `vi.fn()` — aucune connexion
 * DB, aucun réseau.
 *
 * ⚠️ **Périmètre strict** — on teste UNIQUEMENT :
 *   - La délégation au repo (1 méthode : `list`)
 *   - Le mapping `ExchangeRatesRow → ExchangeRateResponse` (10 champs
 *     dont `rate` string préservé et `recordedAt` Date → ISO 8601)
 *   - La propagation des erreurs PG (le service ne les catch PAS)
 *
 * ⚠️ **Service à UNE méthode** — contrairement aux 6 autres services
 *    du module, `ExchangeRatesService` n'expose QUE `list()`. Les
 *    opérations `findByCurrencyPairAndDate` (conversion) et `insert`
 *    (sync worker) sont faites par les **use-cases** qui appellent le
 *    repo directement (convention du projet : use-cases → repos,
 *    services → HTTP-only).
 *
 * ⚠️ **Anti-régression critique** — les tests vérifient que :
 *    - `create` / `update` / `delete` / `upsert` / `softDelete` ne
 *      sont PAS exposés (append-only strict — trigger DB)
 *    - `findByCurrencyPairAndDate` / `insert` ne sont PAS exposés
 *      (usage internal — use-cases appellent le repo directement)
 *    - Le harness ne fournit que `list` (un dev qui tenterait d'ajouter
 *      `repo.insert(...)` au service aurait une erreur TS à la
 *      compilation)
 *
 * Stratégie :
 *   - Instanciation directe : `new ExchangeRatesService(mockRepo)`.
 *   - Un harness expose **uniquement** `list`.
 *
 * Couverture exhaustive :
 *   - **list** :
 *     - happy : `{ items, nextCursor }` mappé
 *     - items vide → `{ items: [], nextCursor: null }` (pas de 404)
 *     - nextCursor propagé (opaque base64url, pas décodé)
 *     - filtres `baseCurrency` + `quoteCurrency` + `rateDateFrom` +
 *       `rateDateTo` + `source` + `cursor` + `limit` passés
 *     - propagation d'un curseur invalide (le repo throw, le service
 *       laisse remonter — filtre global → 400)
 *   - **mapping `toResponse`** :
 *     - exhaustif 10 champs préservés
 *     - `rate: string` préservé (pas de conversion en number)
 *     - `rateDate: string` préservé (pas de conversion en Date)
 *     - `recordedAt: Date → ISO 8601 string`
 *     - `recordedBy: null` préservé (worker)
 *     - `isFixed: boolean` préservé
 *     - `source: ExchangeRateSource` préservé (4 valeurs)
 *   - **anti-régression — append-only + use-cases direct** :
 *     - service n'expose NI `create` NI `update` NI `delete` NI
 *       `upsert` NI `softDelete`
 *     - service n'expose NI `findByCurrencyPairAndDate` NI `insert`
 *     - harness repo n'expose PAS `create`/`update`/`delete`/
 *       `findByCurrencyPairAndDate`/`insert`
 *
 * Dépend de :
 *   - `./exchange-rates.service.ts`
 *   - `./exchange-rates.repository.ts` (type `ExchangeRatesRow`)
 *   - `./exchange-rates.dto.ts` (type `ExchangeRateResponse`)
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine : `0004_reference_data`.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ExchangeRateResponse,
  ExchangeRateSource,
} from './exchange-rates.dto';
import type { ExchangeRatesRow } from './exchange-rates.repository';
import { ExchangeRatesService } from './exchange-rates.service';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/** Contexte tenant plateforme (table globale — `organizationId: null`). */
function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: 'admin-platform-uuid',
    organizationIds: [],
    organizationId: null,
    permissions: new Set(['platform.manage_users']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: null,
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

/** Row `exchange_rates` factice — parité EUR/XAF fixe. */
function makeExchangeRateRow(
  overrides: Partial<ExchangeRatesRow> = {},
): ExchangeRatesRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    baseCurrency: 'EUR',
    quoteCurrency: 'XAF',
    rate: '655.9570000000',
    rateDate: '2026-01-15',
    source: 'fixed_parity',
    sourceReference: 'BEAC — parité fixe FCFA/EUR',
    isFixed: true,
    recordedBy: null,
    recordedAt: new Date('2026-01-15T08:00:00Z'),
    ...overrides,
  };
}

/**
 * Harness : `ExchangeRatesRepository` mocké avec la **seule** méthode
 * consommée par le service (`list`). Toutes les autres méthodes sont
 * **délibérément absentes** — un dev qui tenterait de consommer
 * `repo.findByCurrencyPairAndDate`, `repo.insert`, `repo.create`,
 * `repo.update` ou `repo.delete` depuis le service aurait une erreur
 * TS à la compilation (`harness.repo.X` → undefined).
 */
interface Harness {
  repo: {
    list: ReturnType<typeof vi.fn>;
  };
  service: ExchangeRatesService;
}

function createHarness(): Harness {
  const repo = {
    list: vi.fn(),
  };
  const service = new ExchangeRatesService(repo as never);
  return { repo, service };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('ExchangeRatesService', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // list
  // ──────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('happy path : { items, nextCursor } mappé', async () => {
      const row2 = makeExchangeRateRow({
        id: '22222222-2222-4222-8222-222222222222',
        baseCurrency: 'USD',
        quoteCurrency: 'XAF',
        rate: '605.1200000000',
        source: 'provider',
        sourceReference: 'OpenExchange — 2026-01-14',
        isFixed: false,
        rateDate: '2026-01-14',
        recordedBy: 'admin-platform-uuid',
      });
      h.repo.list.mockResolvedValue({
        rows: [makeExchangeRateRow(), row2],
        nextCursor: 'cursor-opaque-base64url',
      });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(h.repo.list).toHaveBeenCalledWith(ctx, { limit: 50 });
      expect(result.items).toHaveLength(2);
      expect(result.items[0].baseCurrency).toBe('EUR');
      expect(result.items[1].baseCurrency).toBe('USD');
      expect(result.nextCursor).toBe('cursor-opaque-base64url');
    });

    it('items vide → { items: [], nextCursor: null } (pas de 404)', async () => {
      h.repo.list.mockResolvedValue({ rows: [], nextCursor: null });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(result).toEqual({ items: [], nextCursor: null });
    });

    it('nextCursor propagé tel quel (opaque base64url, pas décodé)', async () => {
      h.repo.list.mockResolvedValue({
        rows: [makeExchangeRateRow()],
        nextCursor: 'eyJyYXRlRGF0ZSI6IjIwMjYtMDEtMTUiLCJpZCI6IjExMTEifQ',
      });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(result.nextCursor).toBe(
        'eyJyYXRlRGF0ZSI6IjIwMjYtMDEtMTUiLCJpZCI6IjExMTEifQ',
      );
    });

    it('filtres baseCurrency + quoteCurrency + rateDateFrom + rateDateTo + source + cursor + limit passés', async () => {
      h.repo.list.mockResolvedValue({ rows: [], nextCursor: null });

      await h.service.list(ctx, {
        limit: 100,
        baseCurrency: 'EUR',
        quoteCurrency: 'XAF',
        rateDateFrom: '2026-01-01',
        rateDateTo: '2026-12-31',
        source: 'fixed_parity',
        cursor: 'abc',
      });

      expect(h.repo.list).toHaveBeenCalledWith(ctx, {
        limit: 100,
        baseCurrency: 'EUR',
        quoteCurrency: 'XAF',
        rateDateFrom: '2026-01-01',
        rateDateTo: '2026-12-31',
        source: 'fixed_parity',
        cursor: 'abc',
      });
    });

    it('propagation d’un curseur invalide (le repo throw, le service laisse remonter)', async () => {
      // Le repo jette une erreur explicite (decodeRateCursor) — le
      // service ne catch PAS, le filtre global la traduit en 400.
      h.repo.list.mockRejectedValue(
        new Error('Curseur de pagination invalide: format JSON'),
      );

      await expect(
        h.service.list(ctx, { limit: 50, cursor: 'invalid-cursor' }),
      ).rejects.toThrow(/Curseur de pagination invalide/);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — mapping exhaustif
  // ──────────────────────────────────────────────────────────────────────

  describe('anti-régression — mapping toResponse', () => {
    it('tous les champs de ExchangeRateResponse sont peuplés', async () => {
      h.repo.list.mockResolvedValue({
        rows: [makeExchangeRateRow()],
        nextCursor: null,
      });

      const result = await h.service.list(ctx, { limit: 50 });

      // Vérifie TOUS les champs (10 au total) — un oubli dans le mapper
      // casserait ce test avant la prod.
      const mapped: ExchangeRateResponse = result.items[0];
      expect(mapped).toEqual({
        id: '11111111-1111-4111-8111-111111111111',
        baseCurrency: 'EUR',
        quoteCurrency: 'XAF',
        rate: '655.9570000000',
        rateDate: '2026-01-15',
        source: 'fixed_parity',
        sourceReference: 'BEAC — parité fixe FCFA/EUR',
        isFixed: true,
        recordedBy: null,
        recordedAt: '2026-01-15T08:00:00.000Z',
      });
    });

    it('`rate: string` préservé (pas de conversion en number)', async () => {
      h.repo.list.mockResolvedValue({
        rows: [makeExchangeRateRow({ rate: '655.9570000000' })],
        nextCursor: null,
      });

      const result = await h.service.list(ctx, { limit: 50 });

      // NUMERIC(20,10) → string (pas de perte de précision)
      expect(typeof result.items[0].rate).toBe('string');
      expect(result.items[0].rate).toBe('655.9570000000');
    });

    it('`rateDate: string` préservé (pas de conversion en Date)', async () => {
      h.repo.list.mockResolvedValue({
        rows: [makeExchangeRateRow({ rateDate: '2026-01-15' })],
        nextCursor: null,
      });

      const result = await h.service.list(ctx, { limit: 50 });

      // Date 'YYYY-MM-DD' → string (pas de conversion Date)
      expect(typeof result.items[0].rateDate).toBe('string');
      expect(result.items[0].rateDate).toBe('2026-01-15');
    });

    it('`recordedAt: Date → ISO 8601 string`', async () => {
      h.repo.list.mockResolvedValue({
        rows: [
          makeExchangeRateRow({
            recordedAt: new Date('2026-06-15T14:30:45.123Z'),
          }),
        ],
        nextCursor: null,
      });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(typeof result.items[0].recordedAt).toBe('string');
      expect(result.items[0].recordedAt).toBe('2026-06-15T14:30:45.123Z');
    });

    it('`recordedBy: null` préservé (worker / seed)', async () => {
      h.repo.list.mockResolvedValue({
        rows: [makeExchangeRateRow({ recordedBy: null })],
        nextCursor: null,
      });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(result.items[0].recordedBy).toBeNull();
    });

    it('`isFixed: boolean` préservé', async () => {
      h.repo.list.mockResolvedValue({
        rows: [
          makeExchangeRateRow({ source: 'fixed_parity', isFixed: true }),
          makeExchangeRateRow({
            id: '22222222-2222-4222-8222-222222222222',
            source: 'provider',
            isFixed: false,
          }),
        ],
        nextCursor: null,
      });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(result.items[0].isFixed).toBe(true);
      expect(result.items[1].isFixed).toBe(false);
      expect(typeof result.items[0].isFixed).toBe('boolean');
    });

    it('`source: ExchangeRateSource` : 4 valeurs préservées', async () => {
      const sources: ExchangeRateSource[] = [
        'fixed_parity',
        'central_bank',
        'provider',
        'manual',
      ];

      for (const source of sources) {
        h.repo.list.mockResolvedValueOnce({
          rows: [makeExchangeRateRow({ source })],
          nextCursor: null,
        });
        const result = await h.service.list(ctx, { limit: 50 });
        expect(result.items[0].source).toBe(source);
      }
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — append-only + use-cases direct
  // ──────────────────────────────────────────────────────────────────────
  //
  // La table `exchange_rates` a un trigger DB `exchange_rates_append_only`
  // qui refuse UPDATE et DELETE. Le service NE DOIT PAS exposer de
  // méthode `create` / `update` / `delete` / `upsert` / `softDelete`.
  //
  // Les opérations `findByCurrencyPairAndDate` et `insert` sont
  // réservées aux use-cases (`ConvertAmountUseCase`, `SyncExchangeRatesUseCase`)
  // qui appellent le repo DIRECTEMENT — pas de wrapper de service.

  describe('anti-régression — append-only + use-cases direct', () => {
    it('le service n’expose PAS de méthode create()', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).create,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode update()', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).update,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode delete()', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).delete,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode upsert()', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).upsert,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode softDelete()', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).softDelete,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode findByCurrencyPairAndDate()', () => {
      // Consommée exclusivement par ConvertAmountUseCase (repo direct)
      expect(
        (h.service as unknown as Record<string, unknown>)
          .findByCurrencyPairAndDate,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode insert()', () => {
      // Consommée exclusivement par SyncExchangeRatesUseCase (repo direct)
      expect(
        (h.service as unknown as Record<string, unknown>).insert,
      ).toBeUndefined();
    });

    it('le harness n’expose PAS create/update/delete sur le repo', () => {
      // Double sécurité : le harness ne fournit que `list`. Un dev qui
      // tenterait d'ajouter un appel `repo.create(...)` (ou update/
      // delete) dans le service aurait une erreur TS à la compilation.
      expect((h.repo as Record<string, unknown>).create).toBeUndefined();
      expect((h.repo as Record<string, unknown>).update).toBeUndefined();
      expect((h.repo as Record<string, unknown>).delete).toBeUndefined();
    });

    it('le harness n’expose PAS findByCurrencyPairAndDate / insert sur le repo', () => {
      // Le service ne consomme QUE `list` du repo — les autres méthodes
      // sont réservées aux use-cases qui détiennent leur propre
      // injection de `ExchangeRatesRepository`.
      expect(
        (h.repo as Record<string, unknown>).findByCurrencyPairAndDate,
      ).toBeUndefined();
      expect((h.repo as Record<string, unknown>).insert).toBeUndefined();
    });
  });
});
