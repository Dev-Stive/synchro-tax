/**
 * Rôle : Contrôleur HTTP **self-service** `GET /v1/me/permissions` —
 * retourne les permissions effectives de l'utilisateur authentifié
 * dans une organisation ciblée.
 *
 * ⚠️ **Route self-service (`/me/*`) — PAS org-scoped** :
 *    - `SessionGuard` (global) est actif — pose `ctx.userId` +
 *      `ctx.user`. Sans cookie → 401.
 *    - `OrganizationGuard` (global) est **no-op** — pas de
 *      `:organizationId` dans le path → `ctx.organizationId = null`.
 *    - `PermissionsGuard` (global) est **no-op** — pas de
 *      `@RequirePermission(...)` sur cette route, et de toute façon
 *      `ctx.membershipId = null` sur `/me/*`.
 *
 * ⚠️ **`?organizationId=` REQUIS** — la résolution des permissions
 *    est toujours org-scoped (vue `v_user_effective_permissions`).
 *    Puisque `ctx.organizationId` est null sur `/me/*`, le client
 *    DOIT fournir l'org cible. Un `organizationId` manquant →
 *    **400 Zod**.
 *
 * ⚠️ **Source de vérité = `ResolvePermissionsUseCase`** — qui lit
 *    `v_user_effective_permissions` (+ fallback plateforme). Le
 *    contrôleur fait un simple mapping Set → DTO. **Aucune
 *    reconstruction applicative** — la logique métier vit dans la
 *    vue SQL et le use-case.
 *
 * ⚠️ **Fail-closed sur org inconnue** — si l'`organizationId` est
 *    inconnu / fermé / hors périmètre RLS, la vue retourne 0 ligne
 *    → Set vide → `{ permissions: [] }` (200 OK, pas 404). C'est
 *    volontaire : ne pas révéler l'existence d'une org à un tiers
 *    qui n'en est pas membre.
 *
 * ⚠️ **Aucun `@RequirePermission` ici** — c'est du self-service.
 *    Même logique que `me/organizations` : l'utilisateur consulte
 *    ses propres permissions, pas celles d'un tiers. Poser un
 *    `@RequirePermission` créerait un cercle vicieux (il faut déjà
 *    avoir les permissions pour lire ses permissions).
 *
 * Dépend de :
 *   - `../use-cases/resolve-permissions.use-case.ts`
 *   - `./permissions.dto.ts` (`MyPermissionsQuerySchema`,
 *     `MyPermissionsQuery`, `MyPermissionsResponseDto`,
 *     `MyPermissionsQueryDto`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *
 * Ressources DB touchées : `v_user_effective_permissions` (via le
 *   use-case).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 */

import {
  Controller,
  Get,
  InternalServerErrorException,
  Query,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ResolvePermissionsUseCase } from '../use-cases/resolve-permissions.use-case';
import {
  MyPermissionsQueryDto,
  MyPermissionsQuerySchema,
  MyPermissionsResponseDto,
  type MyPermissionsQuery,
} from './permissions.dto';

/**
 * Contrôleur HTTP self-service des permissions effectives.
 *
 * Un seul endpoint — `GET /v1/me/permissions?organizationId=xxx` —
 * protégé par `SessionGuard` uniquement.
 */
@ApiTags('me/permissions')
@ApiCookieAuth('sessionCookie')
@Controller('me/permissions')
export class MePermissionsController {
  constructor(private readonly resolvePermissions: ResolvePermissionsUseCase) {}

  /**
   * Retourne les permissions effectives de l'utilisateur authentifié
   * dans l'organisation ciblée.
   *
   * Le endpoint agrège :
   *   - les permissions **org-scoped** (via `access_grants` actifs,
   *     filtrées par la vue `v_user_effective_permissions`) ;
   *   - en **fallback** les permissions **plateforme** (`platform.*`)
   *     si le set org est vide — voir JSDoc de
   *     `ResolvePermissionsUseCase` pour la justification.
   *
   * ⚠️ **Un utilisateur peut avoir 0 permission** dans l'org ciblée
   *    (membre `suspended`, `revoked`, ou jamais eu de grant). Le
   *    résultat `{ permissions: [] }` est **valide** — pas 404.
   *
   * ⚠️ **`periodFrom` / `periodTo` optionnels** — permettent de
   *    filtrer les permissions à une période de données (utile pour
   *    les comptables avec un grant restreint).
   *
   * @param ctx   Contexte tenant — `userId` posé par `SessionGuard`
   * @param query Query validé (`organizationId` requis)
   * @returns `{ permissions: string[] }` (triés alphabétiquement)
   *
   * @throws InternalServerErrorException (500) si `ctx.userId` absent
   *         (SessionGuard manquant — bug de câblage)
   * @throws BadRequestException (400) si `organizationId` absent ou
   *         invalide (validation Zod)
   */
  @Get()
  @ApiOperation({
    summary: 'Mes permissions effectives',
    description:
      'Retourne les codes de permission effectifs de l’utilisateur ' +
      'authentifié dans l’organisation ciblée (filtre par période ' +
      'optionnel). Source de vérité : vue `v_user_effective_permissions`. ' +
      'Renvoie `{ permissions: [] }` si aucune permission (membre ' +
      'suspendu, org inconnue, etc.) — fail-closed, pas de 404.',
  })
  @ApiQuery({ type: MyPermissionsQueryDto })
  @ApiResponse({
    status: 200,
    type: MyPermissionsResponseDto,
    description: 'Codes de permission effectifs (triés alphabétiquement)',
  })
  @ApiResponse({
    status: 400,
    description: 'Query invalide (`organizationId` requis, UUID attendu)',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  async myPermissions(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(MyPermissionsQuerySchema))
    query: MyPermissionsQuery,
  ): Promise<MyPermissionsResponseDto> {
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'MePermissionsController : userId manquant (SessionGuard ?)',
      );
    }

    const set = await this.resolvePermissions.execute(ctx, {
      userId: ctx.userId,
      organizationId: query.organizationId,
      periodFrom: query.periodFrom,
      periodTo: query.periodTo,
    });

    return { permissions: [...set].sort() };
  }
}
