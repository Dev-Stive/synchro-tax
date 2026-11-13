/**
 * Rôle : Surface API des taux de change, déléguant à la façade centrale.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /exchange-rates` (liste paginée)
 *   - `GET /exchange-rates/rate` (taux applicable à une paire/date)
 *   - `POST /exchange-rates/convert` (conversion d’un montant)
 *
 * ⚠️ Cette ressource est append-only côté serveur. Aucun endpoint client
 *    de création, mise à jour, suppression ou synchronisation n’existe;
 *    l’écriture est réservée au worker backend.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0014_multicurrency`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste une page de taux via `GET /v1/reference/exchange-rates`.
 *
 * Session requise; la query accepte les devises de base/cotation, une
 * plage de dates, une source et un curseur keyset.
 *
 * @param query Filtres et pagination; absent ou `{}` charge la première page.
 * @returns `ExchangeRatesControllerListResponse` (`items`, `nextCursor`).
 * @throws `ApiError` — 400 si la plage/query est invalide; 401 sans session.
 */
export const listExchangeRates = referenceApi.exchangeRates.list;
/**
 * Lit le taux applicable via `GET /v1/reference/exchange-rates/rate`.
 *
 * Le backend retourne le taux le plus récent dont la date est inférieure
 * ou égale à la date demandée.
 *
 * @param query Codes ISO `base` et `quote`; `date` est facultative.
 * @returns `ExchangeRatesControllerGetRateResponse`.
 * @throws `ApiError` — 400 query invalide; 401 sans session;
 *   404 si aucun taux n’existe à cette date ou avant.
 */
export const getExchangeRate = referenceApi.exchangeRates.getRate;
/**
 * Convertit un montant via `POST /v1/reference/exchange-rates/convert`.
 *
 * ⚠️ Cette opération ne persiste pas de taux. Des taux non fixes peuvent
 *    exiger la capacité d’abonnement `fx.rates.fetch`.
 *
 * @param body Devises source/cible, montant positif et date facultative.
 * @returns `ConvertAmountResponse`, incluant le taux appliqué et le montant converti.
 * @throws `ApiError` — 400 body invalide; 401 sans session;
 *   403 capacité FX absente; 404 devise ou taux introuvable.
 */
export const convertAmount = referenceApi.exchangeRates.convert;
