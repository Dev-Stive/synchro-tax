/**
 * Rôle : Surface API des administrations fiscales. Les appels HTTP
 * typés sont implémentés dans la façade centrale `referenceApi`.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /tax-authorities` et `/tax-authorities/country/:countryCode`
 *   - `GET /tax-authorities/code/:code` et `/tax-authorities/:id`
 *   - `POST /tax-authorities`, `PATCH /tax-authorities/:id`,
 *     `DELETE /tax-authorities/:id`
 *
 * ⚠️ Les lectures nécessitent une session; créer, modifier ou supprimer
 *    requiert en plus un rôle plateforme actif.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0013_cemac_multicountry`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste une page d’administrations via `GET /v1/reference/tax-authorities`.
 *
 * Session requise; la query porte notamment les filtres par pays/type et
 * les paramètres de pagination keyset.
 *
 * @param query Filtres et pagination; absent ou `{}` charge la première page.
 * @returns `TaxAuthoritiesControllerListResponse` (`items`, `nextCursor`).
 * @throws `ApiError` — 400 si la query est invalide; 401 sans session.
 */
export const listTaxAuthorities = referenceApi.taxAuthorities.list;
/**
 * Liste les administrations d’un pays via
 * `GET /v1/reference/tax-authorities/country/:countryCode`.
 *
 * @param countryCode Code pays ISO 3166-1 alpha-2 (ex. `CM`).
 * @returns `TaxAuthoritiesControllerListByCountryResponse` (`TaxAuthorityResponse[]`).
 * @throws `ApiError` — 401 si la session est absente ou expirée.
 */
export const listTaxAuthoritiesByCountry = referenceApi.taxAuthorities.listByCountry;
/**
 * Lit une administration par code via
 * `GET /v1/reference/tax-authorities/code/:code`.
 *
 * @param code Code technique global (ex. `cm_dgi`).
 * @returns `TaxAuthorityResponse` correspondante.
 * @throws `ApiError` — 401 sans session; 404 si le code est inconnu.
 */
export const getTaxAuthorityByCode = referenceApi.taxAuthorities.getByCode;
/**
 * Lit une administration par UUID via `GET /v1/reference/tax-authorities/:id`.
 *
 * @param id UUID de l’administration.
 * @returns `TaxAuthorityResponse` correspondante.
 * @throws `ApiError` — 401 sans session; 404 si l’UUID est inconnu.
 */
export const getTaxAuthority = referenceApi.taxAuthorities.getById;
/**
 * Crée une administration via `POST /v1/reference/tax-authorities`.
 *
 * @param body Données validées par `CreateTaxAuthorityRequest`.
 * @returns `TaxAuthorityResponse` créée (HTTP 201).
 * @throws `ApiError` — 400 body/pays invalide; 401 non connecté;
 *   403 sans rôle plateforme; 409 si le code technique existe déjà.
 */
export const createTaxAuthority = referenceApi.taxAuthorities.create;
/**
 * Modifie une administration via `PATCH /v1/reference/tax-authorities/:id`.
 *
 * @param id UUID de l’administration; pays et code restent immuables.
 * @param body Champs partiels de `UpdateTaxAuthorityRequest`.
 * @returns `TaxAuthorityResponse` mise à jour.
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 404 administration absente.
 */
export const updateTaxAuthority = referenceApi.taxAuthorities.update;
/**
 * Supprime une administration via `DELETE /v1/reference/tax-authorities/:id`.
 *
 * @param id UUID de l’administration.
 * @returns `void` (HTTP 204 sans corps).
 * @throws `ApiError` — 401 non connecté; 403 sans rôle plateforme;
 *   404 administration absente; 409 si elle est référencée.
 */
export const deleteTaxAuthority = referenceApi.taxAuthorities.delete;
