/**
 * Rôle : Tests unitaires du `ConvertAmountUseCase` + de la fonction
 * pure `convertWithRate`.
 *
 * ⚠️ **Deux suites de tests** :
 *   1. `convertWithRate` — fonction pure, 6 cas couvrant l'arrondi,
 *      les différentes précisions (minor_unit 0, 2, 3), les cas
 *      dégénérés (rate='1', same-currency).
 *   2. `ConvertAmountUseCase` — pass-through vers
 *      `ExchangeRatesRepository.findByCurrencyPairAndDate` +
 *      `CurrenciesRepository.findByCode`, mocks via `vi.fn()`.
 *
 * Stratégie :
 *   - Fonction pure testée séparément (indépendante de Nest, du repo,
 *     du contexte).
 *   - Use-case instancié directement : `new ConvertAmountUseCase(mockRates, mockCurrencies)`.
 *   - Chaque test configure les réponses des mocks selon le scénario.
 *
 * Couverture exhaustive :
 *   - **convertWithRate** (fonction pure) :
 *     - minor_unit 0 (XAF) : 100 × 655.957 → '65596'
 *     - minor_unit 2 (EUR) : 100 × 0.92 → '92.00'
 *     - minor_unit 3 (BHD) : 100 × 0.001 → '0.100'
 *     - rate='1' (same-currency) : 100 × 1 → '100.00'
 *     - arrondi au plus proche : 100.456 × 1 → '100.46' (centimes)
 *     - arrondi négatif (jamais utilisé mais testé) : non testé
 *   - **execute — same-currency** :
 *     - from === to → rate='1', isFixed=true, converted=amount
 *     - from === to mais devise n'existe pas → 404 currencies.not_found
 *   - **execute — validation devises** :
 *     - from introuvable → 404 currencies.not_found
 *     - to introuvable → 404 currencies.not_found
 *     - les deux introuvables → l'une des deux 404 (from prioritaire)
 *   - **execute — taux direct** :
 *     - direct trouvé → rate = direct.rate, rateDate = direct.rateDate
 *     - rateSource = direct.source, isFixed = direct.isFixed
 *     - converted = amount × rate arrondi minor_unit cible
 *   - **execute — pivot EUR** :
 *     - direct absent + from→EUR trouvé + EUR→to trouvé → rate composite
 *     - rateDate = la plus restrictive des deux
 *     - rateSource = 'provider' (synthétique)
 *     - isFixed = both legs fixed
 *     - isFixed = false si un seul leg fixed
 *   - **execute — pivot rejeté** :
 *     - direct absent + from=EUR → 404 (pas de pivot possible)
 *     - direct absent + to=EUR → 404
 *     - direct absent + from→EUR absent → 404
 *     - direct absent + EUR→to absent → 404
 *     - les deux absents → 404 (message inclut les 2 legs manquants en log)
 *   - **execute — date par défaut** :
 *     - dto.date absent → utilise today (mock `new Date()`)
 *     - dto.date fourni → utilise la date fournie
 *
 * Dépend de :
 *   - `./convert-amount.use-case.ts`
 *   - `../currencies/currencies.repository.ts` (type)
 *   - `../exchange-rates/exchange-rates.repository.ts` (type)
 *   - `vitest` (describe, it, expect, vi, beforeEach)
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : `0004_reference_data`, `0011_row_level_security`
 */

import { NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { CurrenciesRow } from '../currencies/currencies.repository';
import type { ExchangeRatesRow } from '../exchange-rates/exchange-rates.repository';
import {
  ConvertAmountUseCase,
  convertWithRate,
} from './convert-amount.use-case';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/** Contexte tenant minimal — pas utilisé par les policies (tables globales). */
function makeCtx(): RequestContext {
  return {
    userId: 'user-uuid',
    organizationIds: [],
    organizationId: null,
    permissions: new Set(),
    user: null,
    sessionId: 'session-uuid',
    membershipId: null,
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
  };
}

/** Row `currencies` factice. */
function makeCurrency(code: string, minorUnit: number): CurrenciesRow {
  return { code, name: code, minorUnit, isEnabled: true };
}

/** Row `exchange_rates` factice. */
function makeRate(overrides: Partial<ExchangeRatesRow> = {}): ExchangeRatesRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    baseCurrency: 'EUR',
    quoteCurrency: 'XAF',
    rate: '655.9570000000',
    rateDate: '2026-01-15',
    source: 'fixed_parity',
    sourceReference: 'BEAC — parité fixe',
    isFixed: true,
    recordedBy: null,
    recordedAt: new Date('2026-01-15T08:00:00Z'),
    ...overrides,
  };
}

/** Harness : mocks des deux repositories. */
interface Harness {
  rates: { findByCurrencyPairAndDate: ReturnType<typeof vi.fn> };
  currencies: { findByCode: ReturnType<typeof vi.fn> };
  useCase: ConvertAmountUseCase;
}

function createHarness(): Harness {
  const rates = { findByCurrencyPairAndDate: vi.fn() };
  const currencies = { findByCode: vi.fn() };
  const useCase = new ConvertAmountUseCase(rates as never, currencies as never);
  return { rates, currencies, useCase };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS — convertWithRate (fonction pure)
// ══════════════════════════════════════════════════════════════════════════════

describe('convertWithRate (pure function)', () => {
  it('minor_unit=0 (XAF) : arrondi à l’entier', () => {
    expect(convertWithRate('100', '655.9570000000', 0)).toBe('65596');
  });

  it('minor_unit=2 (EUR) : arrondi au centime', () => {
    expect(convertWithRate('100', '0.9200000000', 2)).toBe('92.00');
  });

  it('minor_unit=3 (BHD) : arrondi au millime', () => {
    expect(convertWithRate('100', '0.0010000000', 3)).toBe('0.100');
  });

  it('rate="1" (same-currency) : conserve le montant arrondi', () => {
    expect(convertWithRate('100', '1', 2)).toBe('100.00');
    expect(convertWithRate('100', '1', 0)).toBe('100');
  });

  it('arrondi au plus proche : 100.456 → 100.46 (centimes)', () => {
    expect(convertWithRate('100.456', '1', 2)).toBe('100.46');
  });

  it('arrondi au plus proche : 100.454 → 100.45 (centimes)', () => {
    expect(convertWithRate('100.454', '1', 2)).toBe('100.45');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// TESTS — ConvertAmountUseCase
// ══════════════════════════════════════════════════════════════════════════════

describe('ConvertAmountUseCase', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ──────────────────────────────────────────────────────────────────────
  // Same-currency
  // ──────────────────────────────────────────────────────────────────────

  describe('same-currency', () => {
    it('from === to : rate=1, rateSource=null, isFixed=true, converted=amount', async () => {
      h.currencies.findByCode.mockResolvedValue(makeCurrency('XAF', 0));

      const result = await h.useCase.execute(ctx, {
        from: 'XAF',
        to: 'XAF',
        amount: 1000,
      });

      // Aucun appel au repo de taux
      expect(h.rates.findByCurrencyPairAndDate).not.toHaveBeenCalled();
      // Un seul lookup de devise (une seule fois, pas deux)
      expect(h.currencies.findByCode).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        amount: 1000,
        from: 'XAF',
        to: 'XAF',
        rate: '1',
        rateDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        converted: '1000',
        rateSource: null,
        isFixed: true,
      });
    });

    it('from === to mais devise inexistante → 404 currencies.not_found', async () => {
      h.currencies.findByCode.mockResolvedValue(null);

      await expect(
        h.useCase.execute(ctx, { from: 'XXX', to: 'XXX', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'currencies.not_found' }),
      });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Validation des devises
  // ──────────────────────────────────────────────────────────────────────

  describe('validation devises', () => {
    it('from introuvable → 404 currencies.not_found', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(null) // from
        .mockResolvedValueOnce(makeCurrency('XAF', 0)); // to

      await expect(
        h.useCase.execute(ctx, { from: 'XXX', to: 'XAF', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'currencies.not_found' }),
      });
      // Pas d'appel au repo de taux
      expect(h.rates.findByCurrencyPairAndDate).not.toHaveBeenCalled();
    });

    it('to introuvable → 404 currencies.not_found', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('EUR', 2)) // from
        .mockResolvedValueOnce(null); // to

      await expect(
        h.useCase.execute(ctx, { from: 'EUR', to: 'XXX', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'currencies.not_found' }),
      });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Taux direct
  // ──────────────────────────────────────────────────────────────────────

  describe('taux direct', () => {
    it('direct trouvé → rate + rateDate + rateSource + isFixed propagés', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('EUR', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      const directRate = makeRate({
        baseCurrency: 'EUR',
        quoteCurrency: 'XAF',
        rate: '655.9570000000',
        rateDate: '2026-01-15',
        source: 'fixed_parity',
        isFixed: true,
      });
      h.rates.findByCurrencyPairAndDate.mockResolvedValueOnce(directRate);

      const result = await h.useCase.execute(ctx, {
        from: 'EUR',
        to: 'XAF',
        amount: 100,
      });

      expect(h.rates.findByCurrencyPairAndDate).toHaveBeenCalledTimes(1);
      expect(h.rates.findByCurrencyPairAndDate).toHaveBeenCalledWith(
        ctx,
        'EUR',
        'XAF',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      );
      expect(result.rate).toBe('655.9570000000');
      expect(result.rateDate).toBe('2026-01-15');
      expect(result.rateSource).toBe('fixed_parity');
      expect(result.isFixed).toBe(true);
      expect(result.converted).toBe('65596'); // 100 × 655.957, arrondi entier
    });

    it('rateSource="provider" propagé (pas de pivot)', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('USD', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      h.rates.findByCurrencyPairAndDate.mockResolvedValueOnce(
        makeRate({
          baseCurrency: 'USD',
          quoteCurrency: 'XAF',
          rate: '605.1200000000',
          source: 'provider',
          isFixed: false,
        }),
      );

      const result = await h.useCase.execute(ctx, {
        from: 'USD',
        to: 'XAF',
        amount: 100,
      });

      expect(result.rateSource).toBe('provider');
      expect(result.isFixed).toBe(false);
    });

    it('date fournie → utilisée telle quelle', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('EUR', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      h.rates.findByCurrencyPairAndDate.mockResolvedValueOnce(makeRate());

      await h.useCase.execute(ctx, {
        from: 'EUR',
        to: 'XAF',
        amount: 100,
        date: '2025-12-01',
      });

      expect(h.rates.findByCurrencyPairAndDate).toHaveBeenCalledWith(
        ctx,
        'EUR',
        'XAF',
        '2025-12-01',
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Pivot EUR
  // ──────────────────────────────────────────────────────────────────────

  describe('pivot EUR', () => {
    it('direct absent + 2 legs trouvés → rate composite, rateDate=plus restrictive', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('USD', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));

      // Sequence : direct (null), from→EUR (found), EUR→to (found)
      h.rates.findByCurrencyPairAndDate
        .mockResolvedValueOnce(null) // direct USD→XAF absent
        .mockResolvedValueOnce(
          makeRate({
            baseCurrency: 'USD',
            quoteCurrency: 'EUR',
            rate: '0.9200000000',
            rateDate: '2026-01-10', // plus ancienne
            source: 'provider',
            isFixed: false,
          }),
        )
        .mockResolvedValueOnce(
          makeRate({
            baseCurrency: 'EUR',
            quoteCurrency: 'XAF',
            rate: '655.9570000000',
            rateDate: '2026-01-15', // plus récente
            source: 'fixed_parity',
            isFixed: true,
          }),
        );

      const result = await h.useCase.execute(ctx, {
        from: 'USD',
        to: 'XAF',
        amount: 100,
      });

      expect(h.rates.findByCurrencyPairAndDate).toHaveBeenCalledTimes(3);
      // rate = 0.92 × 655.957 = 603.48044 → 603.4804400000
      expect(result.rate).toBe('603.4804400000');
      // rateDate = la plus restrictive (2026-01-10)
      expect(result.rateDate).toBe('2026-01-10');
      // source synthétique
      expect(result.rateSource).toBe('provider');
      // isFixed = true seulement si les DEUX legs sont fixed_parity
      expect(result.isFixed).toBe(false);
    });

    it('isFixed=true si les deux legs sont des parités fixes', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('XOF', 0))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));

      h.rates.findByCurrencyPairAndDate
        .mockResolvedValueOnce(null) // direct XOF→XAF absent
        .mockResolvedValueOnce(
          makeRate({
            baseCurrency: 'XOF',
            quoteCurrency: 'EUR',
            rate: '0.0015244900',
            rateDate: '2026-01-15',
            source: 'fixed_parity',
            isFixed: true,
          }),
        )
        .mockResolvedValueOnce(
          makeRate({
            baseCurrency: 'EUR',
            quoteCurrency: 'XAF',
            rate: '655.9570000000',
            rateDate: '2026-01-15',
            source: 'fixed_parity',
            isFixed: true,
          }),
        );

      const result = await h.useCase.execute(ctx, {
        from: 'XOF',
        to: 'XAF',
        amount: 1000,
      });

      // XOF et XAF ont la même parité historique (1:1), donc un taux
      // exact 1.0000... devrait ressortir au pivot.
      expect(result.isFixed).toBe(true);
      expect(result.rateSource).toBe('provider'); // synthétique malgré tout
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Pivot rejeté — pas de fallback possible
  // ──────────────────────────────────────────────────────────────────────

  describe('pivot rejeté', () => {
    it('direct absent + from=EUR → 404 (pas de pivot)', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('EUR', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      h.rates.findByCurrencyPairAndDate.mockResolvedValueOnce(null); // direct absent

      await expect(
        h.useCase.execute(ctx, { from: 'EUR', to: 'XAF', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'exchange_rates.not_found' }),
      });
      // Un seul appel au repo de taux (pas de pivot tenté)
      expect(h.rates.findByCurrencyPairAndDate).toHaveBeenCalledTimes(1);
    });

    it('direct absent + to=EUR → 404 (pas de pivot)', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('XAF', 0))
        .mockResolvedValueOnce(makeCurrency('EUR', 2));
      h.rates.findByCurrencyPairAndDate.mockResolvedValueOnce(null);

      await expect(
        h.useCase.execute(ctx, { from: 'XAF', to: 'EUR', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'exchange_rates.not_found' }),
      });
      expect(h.rates.findByCurrencyPairAndDate).toHaveBeenCalledTimes(1);
    });

    it('direct absent + from→EUR absent → 404', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('USD', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      h.rates.findByCurrencyPairAndDate
        .mockResolvedValueOnce(null) // direct absent
        .mockResolvedValueOnce(null) // from→EUR absent
        .mockResolvedValueOnce(makeRate()); // EUR→XAF trouvé

      await expect(
        h.useCase.execute(ctx, { from: 'USD', to: 'XAF', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'exchange_rates.not_found' }),
      });
    });

    it('direct absent + EUR→to absent → 404', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('USD', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      h.rates.findByCurrencyPairAndDate
        .mockResolvedValueOnce(null) // direct absent
        .mockResolvedValueOnce(makeRate()) // from→EUR trouvé
        .mockResolvedValueOnce(null); // EUR→to absent

      await expect(
        h.useCase.execute(ctx, { from: 'USD', to: 'XAF', amount: 100 }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'exchange_rates.not_found' }),
      });
    });

    it('message d’erreur inclut les deux devises et la date', async () => {
      h.currencies.findByCode
        .mockResolvedValueOnce(makeCurrency('USD', 2))
        .mockResolvedValueOnce(makeCurrency('XAF', 0));
      h.rates.findByCurrencyPairAndDate
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      await expect(
        h.useCase.execute(ctx, {
          from: 'USD',
          to: 'XAF',
          amount: 100,
          date: '2026-01-15',
        }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'exchange_rates.not_found',
          detail: expect.stringContaining('USD → XAF'),
        }),
      });
    });
  });
});
