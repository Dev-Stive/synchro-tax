/**
 * Rôle : Surface API dédiée aux devises, déléguant les appels HTTP à
 * `features/reference/api/api.ts`.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /currencies`, `/currencies/enabled`, `GET /currencies/:code`
 *   - `POST /currencies`, `PATCH /currencies/:code`,
 *     `DELETE /currencies/:code`
 *
 * ⚠️ La liste des devises activées est publique. Les opérations
 *    d’administration nécessitent une session et un rôle plateforme.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0014_multicurrency`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste une page de devises via `GET /v1/reference/currencies`.
 *
 * L’endpoint requiert une session; la query accepte le filtre
 * `isEnabled` et les paramètres de pagination.
 *
 * @param query Filtres et pagination; absent ou `{}` charge la première page.
 * @returns `CurrenciesControllerListResponse` (`items`, `nextCursor`).
 * @throws `ApiError` — 400 si la query est invalide; 401 sans session.
 */
export const listCurrencies = referenceApi.currencies.list;
/**
 * Charge les devises activées via `GET /v1/reference/currencies/enabled`.
 *
 * @returns `CurrencyResponse[]` sans pagination.
 * @throws `ApiError` — erreur réseau ou serveur.
 */
export const listEnabledCurrencies = referenceApi.currencies.listEnabled;
/**
 * Lit une devise via `GET /v1/reference/currencies/:code`.
 *
 * @param code Code ISO 4217 alpha-3 (ex. `XAF`).
 * @returns `CurrencyResponse` correspondante.
 * @throws `ApiError` — 401 sans session; 404 si le code est inconnu.
 */
export const getCurrency = referenceApi.currencies.getByCode;
/**
 * Crée une devise via `POST /v1/reference/currencies` (admin plateforme).
 *
 * @param body Données validées par `CreateCurrencyRequest`.
 * @returns `CurrencyResponse` créée (HTTP 201).
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 409 si le code existe.
 */
export const createCurrency = referenceApi.currencies.create;
/**
 * Modifie une devise via `PATCH /v1/reference/currencies/:code`.
 *
 * @param code Code ISO immuable de la devise.
 * @param body Champs partiels de `UpdateCurrencyRequest`.
 * @returns `CurrencyResponse` mise à jour.
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 404 devise absente.
 */
export const updateCurrency = referenceApi.currencies.update;
/**
 * Supprime une devise via `DELETE /v1/reference/currencies/:code`.
 *
 * @param code Code ISO 4217 alpha-3.
 * @returns `void` (HTTP 204 sans corps).
 * @throws `ApiError` — 401 non connecté; 403 sans rôle plateforme;
 *   404 devise absente; 409 si elle est référencée.
 */
export const deleteCurrency = referenceApi.currencies.delete;
