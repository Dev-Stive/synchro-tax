/**
 * Rôle : Décorateur de route/classe marquant l'accès comme PUBLIC — tous
 * les guards globaux (SessionGuard, OrganizationGuard, PermissionsGuard)
 * doivent laisser passer la requête sans vérification d'authentification
 * ni de permission.
 *
 * Dépend de : rien (`@nestjs/common` uniquement)
 *
 * À respecter :
 *   - S'applique par classe (`@Public()` sur le controller) ou par méthode
 *     (`@Public()` sur une seule route), avec priorité méthode via
 *     `Reflector.getAllAndOverride`.
 *   - Réservé aux routes qui DOIVENT être accessibles sans session :
 *     - `/health/live`, `/health/ready` (sondes LB)
 *     - `/metrics` (protégé séparément par bearer token en prod)
 *     - `/v1/auth/login`, `/v1/auth/register` (auth en cours)
 *     - `/v1/auth/password-reset/request` (reset avant login)
 *   - Ne JAMAIS marquer `@Public()` une route qui lit des données
 *     d'organisation sans autre garde.
 *   - Les guards vérifient `IS_PUBLIC_KEY` via `Reflector.getAllAndOverride` :
 *     la métadonnée de la méthode gagne sur celle de la classe.
 */

import { SetMetadata } from '@nestjs/common';

/** Clé de métadonnée lue par tous les guards. Préfixe `guc:` = pas de collision. */
export const IS_PUBLIC_KEY = 'guc:is-public' as const;

/**
 * Marque une route ou un controller comme public (sans authentification).
 *
 * @example
 * ```ts
 * @Public()
 * @Controller('health')
 * export class HealthController {}
 *
 * @Public()
 * @Post('login')
 * login() {}
 * ```
 */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(IS_PUBLIC_KEY, true);
