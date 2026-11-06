/**
 * Rôle : Service du référentiel `exchange_rates` (feature reference).
 * Contrairement aux 6 autres services du module, il n'a **qu'UNE
 * méthode** : `list()`. Tout le reste est géré par les use-cases qui
 * appellent le repo directement — voir ci-dessous.
 *
 * ⚠️ **Table append-only stricte** — la table a un trigger DB
 *    `exchange_rates_append_only` qui rejette UPDATE et DELETE (même
 *    pour un admin plateforme). Aucun endpoint HTTP n'expose d'écriture
 *    (`POST` / `PATCH` / `DELETE`) : les INSERT passent exclusivement
 *    par `SyncExchangeRatesUseCase` (worker cron), les lectures de
 *    conversion par `ConvertAmountUseCase`.
 *
 * ⚠️ **Table globale plateforme-managed** — pas d'`organization_id`.
 *    La lecture est ouverte à tout utilisateur authentifié (référentiel
 *    public). Aucun `requireOrgId` — `ctx.organizationId = null`
 *    attendu.
 *
 * ⚠️ **Une méthode HTTP-facing** :
 *
 *    - `list(ctx, query)` → `ListExchangeRatesResponseDto`
 *      Exposé par `GET /reference/exchange-rates` (SessionGuard-only).
 *      Pagination keyset `(rateDate DESC, id DESC)` avec curseur
 *      **opaque** base64url (contrairement aux tables `code`-PK qui
 *      paginent sur `code ASC` brut). Filtres : `baseCurrency`,
 *      `quoteCurrency`, `rateDateFrom`, `rateDateTo`, `source`.
 *
 * ⚠️ **PAS de `findByCurrencyPairAndDate` ni `insert` ici** — ces
 *    opérations sont faites par les **use-cases** qui appellent le
 *    **repo directement** :
 *
 *    - `ConvertAmountUseCase` → `ExchangeRatesRepository.findByCurrencyPairAndDate`
 *      (direct + pivot EUR). Le 404 final est levé par le use-case,
 *      pas par le service.
 *    - `SyncExchangeRatesUseCase` → `ExchangeRatesRepository.insert`
 *      (worker cron, append-only strict, `isFixed` dérivé de
 *      `source` par le repo).
 *
 *    **Convention du projet** : contrôleurs HTTP → services → repos ;
 *    use-cases → repos directement (pas de service intermédiaire).
 *    Ce service ne redirige que ce qui est HTTP-facing (`list`).
 *
 * ⚠️ **PAS de méthode `create` / `update` / `delete` / `upsert` /
 *    `softDelete`** — append-only strict. Les tests anti-régression
 *    vérifient leur absence sur le prototype du service ET du harness
 *    repo.
 *
 * Dépend de :
 *   - `./exchange-rates.repository.ts` (`list`, `type ExchangeRatesRow`)
 *   - `./exchange-rates.dto.ts` (`ListExchangeRatesResponseDto`,
 *     `ListExchangeRatesQuery`, `ExchangeRateResponse`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (`RequestContext`)
 *
 * Ressources DB touchées : `exchange_rates` (via repo, SELECT
 *   uniquement).
 *
 * Migrations d'origine : `0004_reference_data`,
 *   `0011_row_level_security`
 */

import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ExchangeRateResponse,
  ListExchangeRatesQuery,
  ListExchangeRatesResponseDto,
} from './exchange-rates.dto';
import {
  ExchangeRatesRepository,
  type ExchangeRatesRow,
} from './exchange-rates.repository';
import { RouteExecutor } from '../../../integrations/route-executor';

const FX_RATES_FETCH_CAPABILITY = 'fx.rates.fetch';

@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);

  constructor(
    private readonly repo: ExchangeRatesRepository,
    private readonly routeExecutor: RouteExecutor,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — LISTE PAGINÉE (HTTP)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des taux de change (admin ou public authentifié).
   *
   * Filtres :
   *   - `baseCurrency` / `quoteCurrency` — paire de devises
   *   - `rateDateFrom` / `rateDateTo` — plage de dates (bornes incluses)
   *   - `source` — origine du taux (`fixed_parity`, `central_bank`,
   *     `provider`, `manual`)
   *
   * Tri : `rateDate DESC, id DESC` — curseur keyset **opaque**
   * base64url (contrairement aux tables `code`-PK qui paginent sur
   * `code ASC` brut). Le curseur est décodé par le repo
   * (`decodeRateCursor`) — un curseur invalide lève une erreur
   * traduite en **400** par le filtre global.
   *
   * ⚠️ **Aucun throw** — une page vide est un résultat valide (pas de
   *    404). Le frontend affiche « aucun taux ne correspond aux
   *    filtres » si `items.length === 0`.
   *
   * @param ctx   Contexte tenant
   * @param query Filtres + pagination (validés par Zod au contrôleur)
   * @returns `{ items, nextCursor }` — `nextCursor` null si dernière
   *          page (ou si la page est vide)
   *
   * @throws Error (via repo) si le curseur fourni est invalide
   *         (format JSON ou clés manquantes) → filtre global → 400
   */
  async list(
    ctx: RequestContext,
    query: ListExchangeRatesQuery,
  ): Promise<ListExchangeRatesResponseDto> {
    const { rows, nextCursor } = await this.repo.list(ctx, query);
    return {
      items: rows.map((r) => this.toResponse(r)),
      nextCursor,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — TAUX SPÉCIFIQUE (HTTP)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne le taux **le plus récent ≤ `date`** pour la paire
   * `(baseCurrency, quoteCurrency)`.
   *
   * Utilisé par `GET /reference/exchange-rates/rate` (SessionGuard-only)
   * — le frontend affiche le taux courant d’une paire.
   *
   * **Tie-breaker** (plusieurs rows même `rate_date`) — appliqué par
   * le repo :
   *   - `is_fixed DESC` : parité officielle prioritaire
   *   - `recorded_at DESC` : la plus récente des mêmes parités
   *
   * ⚠️ **Fallback « dernier taux connu »** — un taux publié il y a
   *    3 jours reste valide pour aujourd’hui tant qu’aucun nouveau
   *    n’est publié (comportement du repo : `rate_date <= $3`).
   *
   * @param ctx           Contexte tenant
   * @param base          Devise de base (ex. `EUR`)
   * @param quote         Devise de cotation (ex. `XAF`)
   * @param date          Date de référence `YYYY-MM-DD` (borne haute
   *                      inclusive)
   * @returns Le DTO du taux le plus récent ≤ date
   *
   * @throws NotFoundException (404, `exchange_rates.not_found`) si
   *         aucun taux n’existe à cette date ou avant
   */
  async getRate(
    ctx: RequestContext,
    base: string,
    quote: string,
    date: string,
  ): Promise<ExchangeRateResponse> {
    const row = await this.repo.findByCurrencyPairAndDate(
      ctx,
      base,
      quote,
      date,
    );
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Taux de change introuvable',
        status: 404,
        detail:
          `Aucun taux pour ${base} → ${quote} à la ` +
          `date ${date} ou avant. Un administrateur plateforme doit ` +
          `insérer un taux (worker sync ou seed).`,
        code: 'exchange_rates.not_found',
      });
    }

    // Gate : seul fixed_parity est gratuit
    if (row.source !== 'fixed_parity') {
      if (!ctx.organizationId) {
        // Devrait être impossible (SessionGuard + OrganizationGuard)
        throw new ForbiddenException({
          type: 'https://guc.cm/errors/forbidden',
          title: 'Contexte organisation manquant',
          status: 403,
          detail: 'Accès aux taux non-fixes impossible sans contexte org.',
          code: 'reference.organization_context_missing',
        });
      }
      const subs = await this.routeExecutor.getActiveSubscriptions(
        ctx.organizationId,
      );
      const has = subs.some((s) =>
        s.included_capabilities.includes(FX_RATES_FETCH_CAPABILITY),
      );
      if (!has) {
        this.logger.warn(
          `Accès taux refusé (gate FX) — org=${ctx.organizationId}, ` +
            `pair=${base}→${quote}, source=${row.source}`,
        );
        throw new ForbiddenException({
          type: 'https://guc.cm/errors/forbidden',
          title: 'Souscription FX requise',
          status: 403,
          detail:
            `L’accès au taux ${base}→${quote} (source = "${row.source}") ` +
            `nécessite une souscription active à "${FX_RATES_FETCH_CAPABILITY}". ` +
            `Seules les parités fixes restent gratuites.`,
          code: 'reference.fx_subscription_required',
        });
      }
    }

    return this.toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Mapping exhaustif `ExchangeRatesRow → ExchangeRateResponse`.
   *
   * Aucune colonne sensible sur cette table (référentiel public). Le
   * mapping est explicite (10 champs) pour garantir la type safety et
   * la cohérence avec les autres services du module.
   *
   * ⚠️ `rate` : `string` NUMERIC(20,10) **préservé tel quel** — pas
   *    de conversion en `number` (perte de précision). Le frontend et
   *    les use-cases consommateurs (`ConvertAmountUseCase`) reçoivent
   *    la string et la manipulent côté serveur avec `Number()`
   *    uniquement pour la multiplication finale.
   *
   * ⚠️ `rateDate` : `string` 'YYYY-MM-DD' **préservé tel quel** — pas
   *    de conversion `Date` (perte du fuseau, ambiguïté). Le driver
   *    `pg` renvoie déjà une string (type parser custom 1082 — voir
   *    la JSDoc du repo).
   *
   * ⚠️ `source` : énumération `ExchangeRateSource` préservée (pas de
   *    cast string générique).
   *
   * ⚠️ `recordedBy` : `string | null` préservé (`null` = worker/seed,
   *    pas d'utilisateur à l'origine).
   *
   * ⚠️ `recordedAt` : `Date` → `string` ISO 8601 (via
   *    `.toISOString()`). Le DTO `ExchangeRateResponse.recordedAt` est
   *    typé `string`, pas `Date`.
   */
  private toResponse(row: ExchangeRatesRow): ExchangeRateResponse {
    return {
      id: row.id,
      baseCurrency: row.baseCurrency,
      quoteCurrency: row.quoteCurrency,
      rate: row.rate,
      rateDate: row.rateDate,
      source: row.source,
      sourceReference: row.sourceReference,
      isFixed: row.isFixed,
      recordedBy: row.recordedBy,
      recordedAt: row.recordedAt.toISOString(),
    };
  }
}
