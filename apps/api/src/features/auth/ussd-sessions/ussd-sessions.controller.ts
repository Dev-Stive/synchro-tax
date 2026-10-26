/**
 * Rôle : Webhook USSD — point d'entrée unique pour les agrégateurs
 * télécom (Twilio, Africa's Talking, opérateurs directs).
 *
 * ⚠️ **Ce contrôleur n'expose AUCUN endpoint CRUD** : les sessions
 * USSD sont créées exclusivement par le webhook (jamais par un client
 * HTTP). Aucun `GET /v1/me/ussd-sessions` — les sessions USSD ne sont
 * pas une ressource self-service.
 *
 * Sécurité : `@Public()` + **HMAC `X-USSD-Signature`** vérifié sur le
 * **body brut**. La signature est calculée par l'agrégateur avec un
 * secret partagé (`SERVICE_HMAC_SECRET`). Sans signature valide, la
 * requête est rejetée en 401 avant même d'atteindre le handler.
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/ussd-sessions/ussd-sessions.service.ts`
 *   - `apps/api/src/features/auth/ussd-sessions/ussd-sessions.dto.ts`
 *   - `apps/api/src/common/decorators/public.decorator.ts`
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *   - `apps/api/src/config/configuration.ts` (HMAC secret)
 *
 * Ressources DB touchées : `ussd_sessions`, `users` (via service).
 *
 * À implémenter :
 *   - `POST /v1/ussd/webhook` — traiter un message USSD
 *
 * À respecter :
 *   - **HMAC obligatoire** : header `X-USSD-Signature` = HMAC-SHA256
 *     hex du body brut. Comparaison à temps constant (anti-timing).
 *   - **`@Public()`** : aucun cookie/session n'est attendu — c'est un
 *     webhook machine-à-machine.
 *   - **Ne renvoie jamais 4xx/5xx** (sauf 401 HMAC) — l'agrégateur
 *     retenterait indéfiniment. Les erreurs métier sont encapsulées
 *     dans la réponse (`{ response, endSession: true }`).
 *   - **`rawBody` requis** : `main.ts` doit créer l'app avec
 *     `NestFactory.create(AppModule, { rawBody: true })`.
 *   - OpenAPI : `@ApiHeader({ name: 'X-USSD-Signature', required: true })`.
 *
 * Migration d'origine : 0019_channels_security
 */

import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';

import { Public } from '../../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AppConfiguration } from '../../../config/configuration';
import type { TenantContext } from '../../../database/tenant-context';
import {
  UssdWebhookInputRequest,
  UssdWebhookInputSchema,
  UssdWebhookResponseBody,
  type UssdWebhookInputDto,
  type UssdWebhookResponseDto,
} from './ussd-sessions.dto';
import { UssdSessionUseCase } from '../use-cases/ussd-session.use-case';

@ApiTags('ussd')
@Controller('ussd')
export class UssdSessionsController {
  private readonly hmacSecret: string;

  constructor(
    private readonly useCase: UssdSessionUseCase,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.hmacSecret = config.get('fastapi.hmacSecret', { infer: true });
    if (!this.hmacSecret || this.hmacSecret.length < 32) {
      throw new Error(
        '[ussd-sessions.controller] SERVICE_HMAC_SECRET absent ou < 32 caractères.',
      );
    }
  }

  /**
   * Webhook USSD.
   *
   * Reçoit un message normalisé de l'agrégateur, le fait traiter par
   * la machine à états, et retourne le texte à afficher + un drapeau
   * `endSession`.
   *
   * ⚠️ Rejette en 401 uniquement si la signature HMAC est absente ou
   * invalide. Toute autre erreur est encapsulée dans la réponse
   * (l'agrégateur ne doit jamais recevoir 5xx).
   */
  @Public()
  @Post('webhook')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Webhook USSD',
    description:
      'Point d’entrée unique pour les agrégateurs télécom. Signé en ' +
      'HMAC-SHA256 (`X-USSD-Signature`). Retourne un texte à afficher ' +
      'et un drapeau `endSession`.',
  })
  @ApiHeader({
    name: 'X-USSD-Signature',
    required: true,
    description: 'HMAC-SHA256 hexadécimal du body brut.',
  })
  @ApiBody({ type: UssdWebhookInputRequest })
  @ApiResponse({ status: 200, type: UssdWebhookResponseBody })
  @ApiResponse({ status: 401, description: 'Signature HMAC invalide' })
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-ussd-signature') signature: string | undefined,
    @Body(new ZodValidationPipe(UssdWebhookInputSchema))
    body: UssdWebhookInputDto,
  ): Promise<UssdWebhookResponseDto> {
    // 1. Vérification HMAC sur le body BRUT (avant Zod ne soit utile).
    this.verifySignature(req.rawBody, signature);

    // 2. Contexte anonyme (webhook non authentifié user).
    const ctx: TenantContext = { userId: null, organizationIds: [] };

    // 3. Traitement (ne throw jamais — voir service).
    return this.useCase.execute(ctx, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérifie `X-USSD-Signature` = HMAC-SHA256(body brut, secret).
   *
   * Comparaison à temps constant via `timingSafeEqual` (anti-timing
   * attack). Les deux buffers doivent être de même longueur (32 bytes
   * pour SHA-256) — sinon on rejette sans comparer.
   *
   * ⚠️ Si `req.rawBody` est undefined (main.ts n'a pas `rawBody: true`),
   * on échoue explicitement — pas de fallback silencieux qui
   * contournerait la sécurité.
   */
  private verifySignature(
    rawBody: Buffer | undefined,
    signature: string | undefined,
  ): void {
    if (!rawBody) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/ussd-raw-body-missing',
        title: 'Configuration serveur invalide',
        status: 401,
        detail:
          'Le body brut n’est pas disponible. Configurez `rawBody: true` ' +
          'dans `NestFactory.create()`.',
        code: 'ussd.raw_body_missing',
      });
    }
    if (!signature || typeof signature !== 'string') {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/ussd-signature-missing',
        title: 'Signature manquante',
        status: 401,
        detail: 'Header `X-USSD-Signature` requis.',
        code: 'ussd.signature_missing',
      });
    }

    const expected = createHmac('sha256', this.hmacSecret)
      .update(rawBody)
      .digest();
    let provided: Buffer;
    try {
      provided = Buffer.from(signature, 'hex');
    } catch {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/ussd-signature-invalid',
        title: 'Signature invalide',
        status: 401,
        code: 'ussd.signature_invalid',
      });
    }

    if (provided.length !== expected.length) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/ussd-signature-invalid',
        title: 'Signature invalide',
        status: 401,
        code: 'ussd.signature_invalid',
      });
    }
    if (!timingSafeEqual(provided, expected)) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/ussd-signature-invalid',
        title: 'Signature invalide',
        status: 401,
        code: 'ussd.signature_invalid',
      });
    }
  }
}
