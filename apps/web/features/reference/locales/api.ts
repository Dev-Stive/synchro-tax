/**
 * Rôle : Surface API dédiée aux locales, déléguant les appels HTTP à
 * `features/reference/api/api.ts`.
 *
 * Dépend de :
 *   - `@/features/reference/api/api` (`referenceApi`)
 *   - `@workspace/contracts` (types des paramètres et réponses)
 *
 * Endpoints :
 *   - `GET /locales`, `/locales/enabled`, `GET /locales/:code`
 *   - `POST /locales`, `PATCH /locales/:code`, `DELETE /locales/:code`
 *
 * ⚠️ Toutes les lectures de locales sont publiques, pour notamment
 *    alimenter le sélecteur de langue avant authentification.
 *    Les mutations requièrent un rôle plateforme.
 *
 * Migrations d’origine : `0004_reference_data`,
 *   `0011_row_level_security`, `0013_cemac_multicountry`.
 */

import { referenceApi } from '@/features/reference/api/api';

/**
 * Liste une page de locales via `GET /v1/reference/locales`.
 *
 * La lecture est publique. Les filtres peuvent porter sur activation,
 * écriture RTL et pagination keyset.
 *
 * @param query Filtres et pagination; absent ou `{}` charge la première page.
 * @returns `LocalesControllerListResponse` (`items`, `nextCursor`).
 * @throws `ApiError` — 400 si la query est invalide; erreur serveur (5xx).
 */
export const listLocales = referenceApi.locales.list;
/**
 * Charge les locales activées via `GET /v1/reference/locales/enabled`.
 *
 * @returns `LocaleResponse[]` sans pagination, publiquement accessible.
 * @throws `ApiError` — erreur réseau ou serveur.
 */
export const listEnabledLocales = referenceApi.locales.listEnabled;
/**
 * Lit une locale via `GET /v1/reference/locales/:code` (endpoint public).
 *
 * @param code Code ISO 639 en minuscules (ex. `fr` ou `swa`).
 * @returns `LocaleResponse` correspondante.
 * @throws `ApiError` — 404 si le code est inconnu; erreur serveur.
 */
export const getLocale = referenceApi.locales.getByCode;
/**
 * Crée une locale via `POST /v1/reference/locales` (admin plateforme).
 *
 * @param body Données validées par `CreateLocaleRequest`.
 * @returns `LocaleResponse` créée (HTTP 201).
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 409 si le code existe.
 */
export const createLocale = referenceApi.locales.create;
/**
 * Modifie une locale via `PATCH /v1/reference/locales/:code`.
 *
 * @param code Code ISO immuable de la locale.
 * @param body Champs partiels de `UpdateLocaleRequest`.
 * @returns `LocaleResponse` mise à jour.
 * @throws `ApiError` — 400 body invalide; 401 non connecté;
 *   403 sans rôle plateforme; 404 locale absente.
 */
export const updateLocale = referenceApi.locales.update;
/**
 * Supprime une locale via `DELETE /v1/reference/locales/:code`.
 *
 * @param code Code ISO 639.
 * @returns `void` (HTTP 204 sans corps).
 * @throws `ApiError` — 401 non connecté; 403 sans rôle plateforme;
 *   404 locale absente; 409 si elle est référencée.
 */
export const deleteLocale = referenceApi.locales.delete;
