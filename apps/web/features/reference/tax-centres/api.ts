/**
 * Rôle : Surface API des centres fiscaux, réutilisant la façade centrale
 * `features/reference/api/api.ts` sans dupliquer de chemins HTTP.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /tax-centres` (liste plafonnée) et
 *     `/tax-centres/authority/:authorityId`
 *   - `GET /tax-centres/:id`, `POST /tax-centres`,
 *     `PATCH /tax-centres/:id`, `DELETE /tax-centres/:id`
 *
 * ⚠️ Toutes les lectures nécessitent une session. Les mutations exigent
 *    un rôle plateforme actif; le code et l’administration parente sont
 *    immuables après création.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0013_cemac_multicountry`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste les centres fiscaux via `GET /v1/reference/tax-centres`.
 *
 * L’endpoint authentifié retourne une liste plafonnée `{ items, count }`,
 * sans curseur; les filtres incluent notamment `authorityId`, `isActive`
 * et `limit`.
 *
 * @param query Filtres de liste; absent ou `{}` utilise les valeurs par défaut backend.
 * @returns `TaxCentresControllerListResponse` (`items`, `count`).
 * @throws `ApiError` — 400 si les filtres sont invalides; 401 sans session.
 */
export const listTaxCentres = referenceApi.taxCentres.list;
/**
 * Liste les centres d’une administration via
 * `GET /v1/reference/tax-centres/authority/:authorityId`.
 *
 * @param authorityId UUID de l’administration fiscale parente.
 * @returns `TaxCentresControllerFindByAuthorityResponse` (`TaxCentreResponse[]`).
 * @throws `ApiError` — 401 si la session est absente ou expirée.
 */
export const listTaxCentresByAuthority = referenceApi.taxCentres.listByAuthority;
/**
 * Lit un centre via `GET /v1/reference/tax-centres/:id`.
 *
 * @param id UUID du centre.
 * @returns `TaxCentreResponse` correspondante.
 * @throws `ApiError` — 401 sans session; 404 si le centre est inconnu.
 */
export const getTaxCentre = referenceApi.taxCentres.getById;
/**
 * Crée un centre via `POST /v1/reference/tax-centres` (admin plateforme).
 *
 * @param body Données validées par `CreateTaxCentreRequest`.
 * @returns `TaxCentreResponse` créée (HTTP 201).
 * @throws `ApiError` — 400 body/administration invalide; 401 non connecté;
 *   403 sans rôle plateforme; 409 si le code est déjà pris sous cette administration.
 */
export const createTaxCentre = referenceApi.taxCentres.create;
/**
 * Modifie un centre via `PATCH /v1/reference/tax-centres/:id`.
 *
 * @param id UUID du centre; administration parente et code immuables.
 * @param body Champs partiels de `UpdateTaxCentreRequest`.
 * @returns `TaxCentreResponse` mise à jour.
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 404 centre absent.
 */
export const updateTaxCentre = referenceApi.taxCentres.update;
/**
 * Supprime un centre via `DELETE /v1/reference/tax-centres/:id`.
 *
 * @param id UUID du centre.
 * @returns `void` (HTTP 204 sans corps).
 * @throws `ApiError` — 401 non connecté; 403 sans rôle plateforme;
 *   404 centre absent; 409 si le centre est référencé.
 */
export const deleteTaxCentre = referenceApi.taxCentres.delete;
