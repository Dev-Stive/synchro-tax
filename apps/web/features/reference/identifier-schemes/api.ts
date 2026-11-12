/**
 * Rôle : Surface API des schémas d’identifiant, délégant les appels à
 * `features/reference/api/api.ts`.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /identifier-schemes` et
 *     `/identifier-schemes/country/:countryCode`
 *   - `GET /identifier-schemes/:code`, `POST`, `PATCH` et `DELETE`
 *
 * ⚠️ Les lectures nécessitent une session. Les mutations exigent un rôle
 *    plateforme actif. Les suppressions échouent si le schéma est
 *    toujours référencé; la désactivation est l’alternative non destructive.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0013_cemac_multicountry`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste une page de schémas via `GET /v1/reference/identifier-schemes`.
 *
 * Session requise; les filtres prennent en charge le pays, le type,
 * l’activation et la pagination keyset.
 *
 * @param query Filtres et pagination; absent ou `{}` charge la première page.
 * @returns `IdentifierSchemesControllerListResponse` (`items`, `nextCursor`).
 * @throws `ApiError` — 400 si la query est invalide; 401 sans session.
 */
export const listIdentifierSchemes = referenceApi.identifierSchemes.list;
/**
 * Liste les schémas nationaux via
 * `GET /v1/reference/identifier-schemes/country/:countryCode`.
 *
 * ⚠️ Les schémas globaux sans pays ne sont pas inclus.
 *
 * @param countryCode Code pays ISO alpha-2.
 * @returns `IdentifierSchemesControllerListByCountryResponse` (`IdentifierSchemeResponse[]`).
 * @throws `ApiError` — 401 si la session est absente ou expirée.
 */
export const listIdentifierSchemesByCountry = referenceApi.identifierSchemes.listByCountry;
/**
 * Lit un schéma via `GET /v1/reference/identifier-schemes/:code`.
 *
 * @param code Code technique global du schéma (ex. `cm_niu`).
 * @returns `IdentifierSchemeResponse` correspondante.
 * @throws `ApiError` — 401 sans session; 404 si le code est inconnu.
 */
export const getIdentifierScheme = referenceApi.identifierSchemes.getByCode;
/**
 * Crée un schéma via `POST /v1/reference/identifier-schemes`.
 *
 * @param body Données validées par `CreateIdentifierSchemeRequest`.
 * @returns `IdentifierSchemeResponse` créée (HTTP 201).
 * @throws `ApiError` — 400 body/invariant regex invalide; 401 non connecté;
 *   403 sans rôle plateforme; 409 si le code existe.
 */
export const createIdentifierScheme = referenceApi.identifierSchemes.create;
/**
 * Modifie un schéma via `PATCH /v1/reference/identifier-schemes/:code`.
 *
 * @param code Code technique immuable du schéma.
 * @param body Champs partiels de `UpdateIdentifierSchemeRequest`.
 * @returns `IdentifierSchemeResponse` mise à jour.
 * @throws `ApiError` — 400 body/invariant regex invalide; 401 non connecté;
 *   403 sans rôle plateforme; 404 schéma absent.
 */
export const updateIdentifierScheme = referenceApi.identifierSchemes.update;
/**
 * Supprime un schéma via `DELETE /v1/reference/identifier-schemes/:code`.
 *
 * @param code Code technique global du schéma.
 * @returns `void` (HTTP 204 sans corps).
 * @throws `ApiError` — 401 non connecté; 403 sans rôle plateforme;
 *   404 schéma absent; 409 si le schéma est référencé.
 */
export const deleteIdentifierScheme = referenceApi.identifierSchemes.delete;
