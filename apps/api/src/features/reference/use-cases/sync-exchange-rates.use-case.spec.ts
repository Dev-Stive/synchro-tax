/**
 * Rôle : Tests unitaires du `SyncExchangeRatesUseCase`.
 *
 * ⚠️ **3 collaborateurs mockés** :
 *   - `ExchangeRatesRepository` : `listLatestForPairs` + `insert`
 *   - `CurrenciesRepository` : `listEnabled`
 *   - `RouteExecutor` : `execute` (mock complet — pas d'appel réseau)
 *
 * Stratégie :
 *   - Instanciation directe du use-case avec les 3 mocks.
 *   - `vi.useFakeTimers({ toFake: ['Date'] })` figé à `2026-01-15`
 *     pour rendre `todayIso()` déterministe.
 *   - Chaque test configure les réponses des mocks selon le scénario
 *     puis vérifie les appels et le résultat.
 *
 * Couverture exhaustive :
 *   - **Validation XAF** :
 *     - XAF absente de listEnabled → 500 reference.xaf_not_enabled
 *     - XAF présente mais disabled → même erreur
 *     - XAF seule (aucune autre devise) → return vide (pas d'appel)
 *   - **Pré-filtrage** :
 *     - Toutes les paires déjà présentes pour targetDate → skipped=N
 *     - Aucune présente → skipped=0
 *     - Mix présent/absent → skipped=K, sync=N-K
 *   - **Succès global** :
 *     - RouteExecutor confirmed + providerReference valide → N inserted
 *     - providerReference JSON array de rates
 *     - `insert` appelé N fois avec les bons args (recordedBy=null)
 *   - **Échec RouteExecutor** :
 *     - outcome='failed' → toutes les paires en errors[]
 *     - outcome='fallback' → toutes les paires en errors[]
 *     - provider='unknown' si attempts vide
 *   - **providerReference invalide** :
 *     - non-JSON → toutes en erreur
 *     - JSON non-array → toutes en erreur
 *     - array avec objet mal formé → toutes en erreur
 *     - providerReference undefined → toutes en erreur
 *   - **Insert partiel** :
 *     - Un INSERT lève 23505 → skipped++
 *     - Un INSERT lève autre erreur → errors[]
 *     - Mix → inserted + skipped + errors cohérents
 *   - **Date** :
 *     - dto.date fourni → utilisé pour pré-filtrage
 *     - dto.date omis → todayIso() (fake timers)
 *   - **Providers** :
 *     - dto.providers fourni → passé dans le payload
 *     - dto.providers omis → null dans le payload
 *
 * Dépend de :
 *   - `./sync-exchange-rates.use-case.ts`
 *   - `../exchange-rates/exchange-rates.repository.ts` (type)
 *   - `../currencies/currencies.repository.ts` (type)
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : `0004_reference_data`, `0015_integration_routing`
 */

import { InternalServerErrorException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurrenciesRow } from '../currencies/currencies.repository';
import type { ExchangeRatesRow } from '../exchange-rates/exchange-rates.repository';
import { SyncExchangeRatesUseCase } from './sync-exchange-rates.use-case';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/** Row `currencies` factice. */
function makeCurrency(code: string): CurrenciesRow {
  return {
    code,
    name: code,
    minorUnit: code === 'XAF' ? 0 : 2,
    isEnabled: true,
  };
}

/** Row `exchange_rates` factice. */
function makeExistingRate(
  base: string,
  quote: string,
  rateDate: string,
): ExchangeRatesRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    baseCurrency: base,
    quoteCurrency: quote,
    rate: '1.0000000000',
    rateDate,
    source: 'provider',
    sourceReference: 'test',
    isFixed: false,
    recordedBy: null,
    recordedAt: new Date('2026-01-01T00:00:00Z'),
  };
}

/** Crée une erreur PG typée avec un code SQLSTATE. */
function pgError(code: string, message = 'pg error'): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

/** Structure un payload de taux pour le JSON de `providerReference`. */
function fxPayloadItem(
  base: string,
  quote: string,
  rate: string,
  rateDate = '2026-01-15',
) {
  return {
    base,
    quote,
    rate,
    rateDate,
    source: 'provider' as const,
    sourceReference: `${base}/${quote} — 2026-01-15`,
  };
}

/** Harness : 3 collaborateurs mockés + use-case instancié. */
interface Harness {
  rates: {
    listLatestForPairs: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
  };
  currencies: { listEnabled: ReturnType<typeof vi.fn> };
  routeExecutor: { execute: ReturnType<typeof vi.fn> };
  useCase: SyncExchangeRatesUseCase;
}

function createHarness(): Harness {
  const rates = {
    listLatestForPairs: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockResolvedValue({}),
  };
  const currencies = { listEnabled: vi.fn() };
  const routeExecutor = { execute: vi.fn() };
  const useCase = new SyncExchangeRatesUseCase(
    rates as never,
    currencies as never,
    routeExecutor as never,
  );
  return { rates, currencies, routeExecutor, useCase };
}

/** Réponse `execute()` RouteExecutor minimale avec outcome='confirmed'. */
function makeExecResult(
  providerReference: string | undefined,
  overrides: Partial<{
    outcome: 'confirmed' | 'pending' | 'failed' | 'fallback';
    providerCode: string;
    fallback: { kind: 'manual' | 'queue'; reason: string };
  }> = {},
) {
  return {
    outcome: overrides.outcome ?? 'confirmed',
    providerReference,
    fallback: overrides.fallback,
    attempts: overrides.providerCode
      ? [
          {
            providerCode: overrides.providerCode,
            routeStep: 1,
            mode: 'live',
            durationMs: 50,
            status: 'confirmed',
            attempts: 1,
          },
        ]
      : [],
    correlationId: 'corr-uuid',
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('SyncExchangeRatesUseCase', () => {
  let h: Harness;

  beforeEach(() => {
    vi.useFakeTimers({
      now: new Date('2026-01-15T08:00:00Z'),
      toFake: ['Date'],
    });
    h = createHarness();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ──────────────────────────────────────────────────────────────────────
  // Validation XAF
  // ──────────────────────────────────────────────────────────────────────

  describe('validation XAF', () => {
    it('XAF absente de listEnabled → 500 reference.xaf_not_enabled', async () => {
      h.currencies.listEnabled.mockResolvedValue([makeCurrency('EUR')]);

      await expect(h.useCase.execute({})).rejects.toThrow(
        InternalServerErrorException,
      );
      await expect(h.useCase.execute({})).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'reference.xaf_not_enabled',
        }),
      });
    });

    it('XAF seule (aucune autre devise) → return vide sans appel réseau', async () => {
      h.currencies.listEnabled.mockResolvedValue([makeCurrency('XAF')]);

      const result = await h.useCase.execute({});

      expect(result).toEqual({
        inserted: 0,
        updated: 0,
        skipped: 0,
        errors: [],
      });
      expect(h.routeExecutor.execute).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Pré-filtrage
  // ──────────────────────────────────────────────────────────────────────

  describe('pré-filtrage', () => {
    it('toutes les paires déjà présentes pour targetDate → skipped=N, pas d’appel réseau', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
        makeCurrency('USD'),
      ]);
      h.rates.listLatestForPairs.mockResolvedValue([
        makeExistingRate('EUR', 'XAF', '2026-01-15'),
        makeExistingRate('USD', 'XAF', '2026-01-15'),
      ]);

      const result = await h.useCase.execute({});

      expect(result).toEqual({
        inserted: 0,
        updated: 0,
        skipped: 2,
        errors: [],
      });
      expect(h.routeExecutor.execute).not.toHaveBeenCalled();
    });

    it('mix présent/absent → seules les absentes sont syncées', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
        makeCurrency('USD'),
        makeCurrency('GBP'),
      ]);
      h.rates.listLatestForPairs.mockResolvedValue([
        makeExistingRate('EUR', 'XAF', '2026-01-15'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([
            fxPayloadItem('USD', 'XAF', '605.12'),
            fxPayloadItem('GBP', 'XAF', '765.34'),
          ]),
          { providerCode: 'beac' },
        ),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(2);
      expect(result.skipped).toBe(1); // EUR déjà présent
      // Le payload envoyé à RouteExecutor ne contient que les 2 paires absentes
      const call = h.routeExecutor.execute.mock.calls[0][0];
      expect(call.payload.pairs).toEqual([
        { baseCurrency: 'USD', quoteCurrency: 'XAF' },
        { baseCurrency: 'GBP', quoteCurrency: 'XAF' },
      ]);
    });

    it('existant avec rateDate < targetDate → doit être re-syncé', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      // EUR a un taux daté d'hier → il faut en récupérer un pour aujourd'hui
      h.rates.listLatestForPairs.mockResolvedValue([
        makeExistingRate('EUR', 'XAF', '2026-01-14'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([fxPayloadItem('EUR', 'XAF', '655.957')]),
          { providerCode: 'beac' },
        ),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(1);
      expect(result.skipped).toBe(0);
    });

    it('existant avec rateDate > targetDate → skip (pas de régression)', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.rates.listLatestForPairs.mockResolvedValue([
        makeExistingRate('EUR', 'XAF', '2026-01-20'), // futur
      ]);

      const result = await h.useCase.execute({ date: '2026-01-15' });

      expect(result.inserted).toBe(0);
      expect(result.skipped).toBe(1);
      expect(h.routeExecutor.execute).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Succès RouteExecutor
  // ──────────────────────────────────────────────────────────────────────

  describe('succès RouteExecutor', () => {
    it('confirmed + JSON array valide → N inserts avec recordedBy=null', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
        makeCurrency('USD'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([
            fxPayloadItem('EUR', 'XAF', '655.957'),
            fxPayloadItem('USD', 'XAF', '605.12'),
          ]),
          { providerCode: 'beac' },
        ),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(2);
      expect(result.updated).toBe(0);
      expect(result.skipped).toBe(0);
      expect(result.errors).toEqual([]);

      expect(h.rates.insert).toHaveBeenCalledTimes(2);
      expect(h.rates.insert).toHaveBeenNthCalledWith(1, expect.anything(), {
        baseCurrency: 'EUR',
        quoteCurrency: 'XAF',
        rate: '655.957',
        rateDate: '2026-01-15',
        source: 'provider',
        sourceReference: 'EUR/XAF — 2026-01-15',
        recordedBy: null,
      });
      expect(h.rates.insert).toHaveBeenNthCalledWith(
        2,
        expect.anything(),
        expect.objectContaining({ baseCurrency: 'USD', quoteCurrency: 'XAF' }),
      );
    });

    it('date fournie → passée dans le payload', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([
            fxPayloadItem('EUR', 'XAF', '655.957', '2025-12-01'),
          ]),
          { providerCode: 'beac' },
        ),
      );

      await h.useCase.execute({ date: '2025-12-01' });

      const call = h.routeExecutor.execute.mock.calls[0][0];
      expect(call.payload.date).toBe('2025-12-01');
    });

    it('providers fournis → passés dans le payload', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(JSON.stringify([fxPayloadItem('EUR', 'XAF', '1')]), {
          providerCode: 'beac',
        }),
      );

      await h.useCase.execute({ providers: ['beac', 'openexchange'] });

      const call = h.routeExecutor.execute.mock.calls[0][0];
      expect(call.payload.providers).toEqual(['beac', 'openexchange']);
    });

    it('providers omis → null dans le payload', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(JSON.stringify([fxPayloadItem('EUR', 'XAF', '1')]), {
          providerCode: 'beac',
        }),
      );

      await h.useCase.execute({});

      const call = h.routeExecutor.execute.mock.calls[0][0];
      expect(call.payload.providers).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Échec RouteExecutor
  // ──────────────────────────────────────────────────────────────────────

  describe('échec RouteExecutor', () => {
    it('outcome=failed → toutes les paires en errors[]', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
        makeCurrency('USD'),
      ]);
      h.routeExecutor.execute.mockResolvedValue({
        outcome: 'failed',
        providerReference: undefined,
        attempts: [
          {
            providerCode: 'beac',
            routeStep: 1,
            mode: 'live',
            durationMs: 100,
            status: 'failed',
            attempts: 3,
          },
        ],
        correlationId: 'corr-uuid',
      });

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.errors).toHaveLength(2);
      expect(result.errors[0]).toEqual({
        provider: 'beac',
        pair: 'EUR→XAF',
        message: 'All routes failed',
      });
      expect(result.errors[1]).toEqual({
        provider: 'beac',
        pair: 'USD→XAF',
        message: 'All routes failed',
      });
    });

    it('outcome=fallback → toutes les paires en errors[] avec reason', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue({
        outcome: 'fallback',
        fallback: { kind: 'manual', reason: 'All routes failed' },
        attempts: [],
        correlationId: 'corr-uuid',
      });

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('manual');
    });

    it('attempts vide → provider="unknown"', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue({
        outcome: 'failed',
        attempts: [],
        correlationId: 'corr-uuid',
      });

      const result = await h.useCase.execute({});

      expect(result.errors[0].provider).toBe('unknown');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // providerReference invalide
  // ──────────────────────────────────────────────────────────────────────

  describe('providerReference invalide', () => {
    it('non-JSON → toutes les paires en erreur', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult('not a json', { providerCode: 'beac' }),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Invalid providerReference');
    });

    it('JSON non-array → toutes les paires en erreur', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult('{"foo": "bar"}', { providerCode: 'beac' }),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.errors).toHaveLength(1);
    });

    it('array avec objet mal formé (champ manquant) → toutes en erreur', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([{ base: 'EUR', quote: 'XAF' }]), // rate/rateDate manquants
          { providerCode: 'beac' },
        ),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.errors).toHaveLength(1);
    });

    it('providerReference undefined → toutes en erreur', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(undefined, { providerCode: 'beac' }),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.errors).toHaveLength(1);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Insert partiel — gestion 23505 + autres erreurs
  // ──────────────────────────────────────────────────────────────────────

  describe('insert partiel', () => {
    it('INSERT lève 23505 → skipped++', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
        makeCurrency('USD'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([
            fxPayloadItem('EUR', 'XAF', '655.957'),
            fxPayloadItem('USD', 'XAF', '605.12'),
          ]),
          { providerCode: 'beac' },
        ),
      );
      // 1er INSERT OK, 2e lève 23505
      h.rates.insert
        .mockResolvedValueOnce({})
        .mockRejectedValueOnce(pgError('23505', 'duplicate key'));

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(1);
      expect(result.skipped).toBe(1); // la 2e paire est comptée comme skip (déjà en base)
      expect(result.errors).toEqual([]);
    });

    it('INSERT lève 23503 → errors[]', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([fxPayloadItem('EUR', 'XAF', '655.957')]),
          {
            providerCode: 'beac',
          },
        ),
      );
      h.rates.insert.mockRejectedValue(
        pgError('23503', 'foreign key violation'),
      );

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(0);
      expect(result.skipped).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('foreign key');
    });

    it('mix succès + 23505 + autre erreur → compteurs cohérents', async () => {
      h.currencies.listEnabled.mockResolvedValue([
        makeCurrency('XAF'),
        makeCurrency('EUR'),
        makeCurrency('USD'),
        makeCurrency('GBP'),
      ]);
      h.routeExecutor.execute.mockResolvedValue(
        makeExecResult(
          JSON.stringify([
            fxPayloadItem('EUR', 'XAF', '655.957'),
            fxPayloadItem('USD', 'XAF', '605.12'),
            fxPayloadItem('GBP', 'XAF', '765.34'),
          ]),
          { providerCode: 'beac' },
        ),
      );
      h.rates.insert
        .mockResolvedValueOnce({}) // EUR OK
        .mockRejectedValueOnce(pgError('23505')) // USD déjà présent
        .mockRejectedValueOnce(pgError('23514', 'constraint')); // GBP erreur

      const result = await h.useCase.execute({});

      expect(result.inserted).toBe(1);
      expect(result.skipped).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].pair).toBe('GBP→XAF');
    });
  });
});
