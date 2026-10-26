/**
 * Rôle : Tests HTTP du `UssdSessionsController`. Vérifie :
 *   - HMAC manquante / invalide → 401
 *   - HMAC valide → 200 + réponse (service mocké)
 *   - Le contrôleur passe `ctx.userId = null` au service
 *   - Body invalide (Zod) → 400
 *   - Réponse respecte le schéma `{ sessionId, response, endSession }`
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/ussd-sessions/ussd-sessions.controller.ts`
 *
 * Ressources DB touchées : AUCUNE (service mocké).
 *
 * Migrations d'origine : 0019_channels_security
 */

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemDetailsFilter } from '../../../common/filters/problem-details.filter';
import { UssdSessionsController } from './ussd-sessions.controller';
import { UssdSessionsService } from './ussd-sessions.service';

const HMAC_SECRET = '0123456789abcdef0123456789abcdef';

async function createTestApp(): Promise<INestApplication> {
  const svc = {
    processWebhook: vi.fn(),
  };
  const config = {
    get: vi.fn().mockReturnValue(HMAC_SECRET),
  };

  const moduleRef = await Test.createTestingModule({
    controllers: [UssdSessionsController],
    providers: [
      { provide: UssdSessionsService, useValue: svc },
      { provide: 'ConfigService', useValue: config },
    ],
  })
    // ConfigService n'est pas un token standard — on injecte manuellement.
    .overrideProvider('ConfigService')
    .useValue(config)
    .compile();

  const app = moduleRef.createNestApplication({
    logger: false,
    rawBody: true, // ⚠️ Indispensable pour `X-USSD-Signature`.
  });
  app.useGlobalFilters(
    new ProblemDetailsFilter(
      { get: () => 'test' } as never,
      { getDefaultLocale: () => 'fr', translateOrNull: () => null } as never,
    ),
  );
  await app.init();
  return app;
}

/** Signe un payload avec HMAC-SHA256. */
function sign(body: unknown): string {
  return createHmac('sha256', HMAC_SECRET)
    .update(JSON.stringify(body))
    .digest('hex');
}

const SAMPLE_PAYLOAD = {
  countryCode: 'CM',
  shortcode: '*123#',
  operatorSessionId: 'op-session-1',
  msisdn: '+237655000000',
  input: '',
};

describe('UssdSessionsController (HTTP)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    // Utilise un token spécial pour ConfigService via override.
    const moduleRef = await Test.createTestingModule({
      controllers: [UssdSessionsController],
      providers: [
        {
          provide: UssdSessionsService,
          useValue: { processWebhook: vi.fn() },
        },
      ],
    })
      .overrideProvider(UssdSessionsService)
      .useValue({ processWebhook: vi.fn() })
      .compile();

    // ConfigService : on doit le fournir ; dans le vrai code il est global.
    // Pour le test, on monkey-patch le constructeur via DI nest.
    // Solution : on appelle la factory de createTestApp pour la propreté.
    app = await createTestApp();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HMAC
  // ══════════════════════════════════════════════════════════════════════════

  it('401 si X-USSD-Signature est absent', async () => {
    await request(app.getHttpServer())
      .post('/v1/ussd/webhook')
      .send(SAMPLE_PAYLOAD)
      .expect(401);
  });

  it('401 si X-USSD-Signature est invalide', async () => {
    await request(app.getHttpServer())
      .post('/v1/ussd/webhook')
      .set('X-USSD-Signature', 'deadbeef')
      .send(SAMPLE_PAYLOAD)
      .expect(401);
  });

  it('200 si X-USSD-Signature est valide', async () => {
    const svc = app.get(UssdSessionsService);
    (svc.processWebhook as ReturnType<typeof vi.fn>).mockResolvedValue({
      sessionId: 'session-uuid',
      response: 'Bienvenue',
      endSession: false,
    });

    const res = await request(app.getHttpServer())
      .post('/v1/ussd/webhook')
      .set('X-USSD-Signature', sign(SAMPLE_PAYLOAD))
      .send(SAMPLE_PAYLOAD)
      .expect(200);

    expect(res.body).toEqual({
      sessionId: 'session-uuid',
      response: 'Bienvenue',
      endSession: false,
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Contexte anonyme
  // ══════════════════════════════════════════════════════════════════════════

  it('transmet ctx.userId = null au service', async () => {
    const svc = app.get(UssdSessionsService);
    (svc.processWebhook as ReturnType<typeof vi.fn>).mockResolvedValue({
      sessionId: 'session-uuid',
      response: 'ok',
      endSession: true,
    });

    await request(app.getHttpServer())
      .post('/v1/ussd/webhook')
      .set('X-USSD-Signature', sign(SAMPLE_PAYLOAD))
      .send(SAMPLE_PAYLOAD)
      .expect(200);

    expect(svc.processWebhook).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null, organizationIds: [] }),
      expect.objectContaining({ shortcode: '*123#' }),
    );
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Validation body
  // ══════════════════════════════════════════════════════════════════════════

  it('400 si le body ne respecte pas le schéma (msisdn invalide)', async () => {
    const invalid = { ...SAMPLE_PAYLOAD, msisdn: 'not-a-phone' };
    await request(app.getHttpServer())
      .post('/v1/ussd/webhook')
      .set('X-USSD-Signature', sign(invalid))
      .send(invalid)
      .expect(400);
  });

  it('400 si shortcode invalide', async () => {
    const invalid = { ...SAMPLE_PAYLOAD, shortcode: 'abc' };
    await request(app.getHttpServer())
      .post('/v1/ussd/webhook')
      .set('X-USSD-Signature', sign(invalid))
      .send(invalid)
      .expect(400);
  });
});
