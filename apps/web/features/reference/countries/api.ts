/**
 * Rôle : Surface API dédiée aux pays, conservée pour les imports par
 * ressource. Toute l’implémentation HTTP et sa documentation détaillée
 * résident dans la façade centrale `features/reference/api/api.ts`.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /countries`, `/countries/enabled`, `/countries/cemac`,
 *     `GET /countries/:code`
 *   - `POST /countries`, `PATCH /countries/:code`,
 *     `DELETE /countries/:code`
 *
 * ⚠️ Les lectures `enabled` sont publiques; la lecture CEMAC et les
 *    opérations d’administration requièrent une session. Les mutations
 *    nécessitent également un rôle plateforme.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0013_cemac_multicountry`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste une page de pays via `GET /v1/reference/countries`.
 *
 * L’endpoint est authentifié et accepte les filtres CEMAC/OHADA,
 * activation, recherche textuelle et pagination keyset.
 *
 * @param query Filtres et pagination; absent ou `{}` charge la première page.
 * @returns `CountriesControllerListResponse` avec `items` et `nextCursor`.
 * @throws `ApiError` — 400 si la query est invalide; 401 sans session.
 */
export const listCountries = referenceApi.countries.list;
/**
 * Charge les pays activés via `GET /v1/reference/countries/enabled`.
 *
 * @returns `CountryResponse[]` sans pagination.
 * @throws `ApiError` — erreur réseau ou serveur.
 */
export const listEnabledCountries = referenceApi.countries.listEnabled;
/**
 * Charge les pays CEMAC via `GET /v1/reference/countries/cemac`.
 *
 * @returns `CountryResponse[]` sans pagination.
 * @throws `ApiError` — 401 sans session; erreur serveur.
 */
export const listCemacCountries = referenceApi.countries.listCemac;
/**
 * Lit un pays via `GET /v1/reference/countries/:code`.
 *
 * @param code Code ISO 3166-1 alpha-2 (ex. `CM`).
 * @returns `CountryResponse` du pays correspondant.
 * @throws `ApiError` — 401 sans session; 404 si le code est inconnu.
 */
export const getCountry = referenceApi.countries.getByCode;
/**
 * Crée un pays via `POST /v1/reference/countries` (admin plateforme).
 *
 * @param body Données validées par `CreateCountryRequest`.
 * @returns `CountryResponse` créée (HTTP 201).
 * @throws `ApiError` — 400 body/référence invalide; 401 non connecté;
 *   403 sans rôle plateforme; 409 code déjà utilisé.
 */
export const createCountry = referenceApi.countries.create;
/**
 * Modifie un pays via `PATCH /v1/reference/countries/:code`.
 *
 * @param code Code ISO du pays, immuable.
 * @param body Champs partiels de `UpdateCountryRequest`.
 * @returns `CountryResponse` mise à jour.
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 404 pays absent.
 */
export const updateCountry = referenceApi.countries.update;
/**
 * Supprime un pays via `DELETE /v1/reference/countries/:code`.
 *
 * @param code Code ISO alpha-2 du pays.
 * @returns `void` (HTTP 204 sans corps).
 * @throws `ApiError` — 401 non connecté; 403 sans rôle plateforme;
 *   404 pays absent; 409 si le pays est référencé.
 */
export const deleteCountry = referenceApi.countries.delete;
