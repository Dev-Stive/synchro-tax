/**
 * Rôle : Contrôleur self-service `/v1/me/mfa/recovery-codes` — gestion
 * des codes de secours de l'utilisateur (métadonnées + régénération).
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/mfa-recovery-codes/mfa-recovery-codes.service.ts`
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *   - `apps/api/src/common/guards/session.guard.ts` (global, via APP_GUARD)
 *
 * Ressources DB touchées : `mfa_recovery_codes` (via le service).
 *
 * À implémenter :
 *   - `GET  /` → métadonnées (remaining, total, codes[])
 *   - `POST /` → régénération (retourne 10 codes en clair, ONE-SHOT)
 *
 * À respecter :
 *   - **Aucun `@Public()`** — session requise.
 *   - Pas de `OrganizationGuard` ni `PermissionsGuard` : self-service.
 *   - **`POST /` supprime les anciens codes** avant d'insérer les
 *     nouveaux — l'utilisateur doit sauvegarder les nouveaux codes
 *     immédiatement.
 *   - Le retour de `POST /` contient les codes en clair — le client doit
 *     les afficher en one-shot et ne PAS les re-demander.
 *   - OpenAPI : `@ApiCookieAuth('sessionCookie')`.
 *
 * Migration d'origine : 0019_channels_security
 */

import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import {
  RecoveryCodesListResponseDto,
  RegenerateRecoveryCodesRequest,
  RegenerateRecoveryCodesResponseDto,
  RegenerateRecoveryCodesSchema,
  type RegenerateRecoveryCodesDto,
} from './mfa-recovery-codes.dto';
import { MfaRecoveryCodesService } from './mfa-recovery-codes.service';

@ApiTags('me/mfa/recovery-codes')
@ApiCookieAuth('sessionCookie')
@Controller('me/mfa/recovery-codes')
export class MfaRecoveryCodesController {
  constructor(private readonly codes: MfaRecoveryCodesService) {}

  /**
   * Liste les codes de secours (métadonnées uniquement).
   */
  @Get()
  @ApiOperation({
    summary: 'Liste des codes de secours (métadonnées)',
    description:
      'Retourne le nombre de codes restants et les métadonnées de chaque ' +
      'code. Les codes en clair ne sont jamais renvoyés ici.',
  })
  @ApiResponse({ status: 200, type: RecoveryCodesListResponseDto })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async list(
    @CurrentContext() ctx: RequestContext,
  ): Promise<RecoveryCodesListResponseDto> {
    return this.codes.listForUser(ctx, ctx.userId!);
  }

  /**
   * Régénère les codes de secours.
   *
   * ⚠️ Les anciens codes sont supprimés — l'utilisateur doit sauvegarder
   * les nouveaux immédiatement. Le retour contient les codes en clair
   * une seule fois.
   */
  @Post()
  @ApiOperation({
    summary: 'Régénérer les codes de secours',
    description:
      'Supprime les anciens codes et génère 10 nouveaux codes en clair ' +
      '(retournés UNE SEULE FOIS).',
  })
  @ApiBody({ type: RegenerateRecoveryCodesRequest, required: false })
  @ApiResponse({ status: 201, type: RegenerateRecoveryCodesResponseDto })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async regenerate(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(RegenerateRecoveryCodesSchema))
    _body: RegenerateRecoveryCodesDto,
  ): Promise<RegenerateRecoveryCodesResponseDto> {
    const codes = await this.codes.generateForUser(ctx, ctx.userId!);
    return { codes };
  }
}
