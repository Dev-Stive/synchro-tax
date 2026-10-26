/**
 * Rôle : Tests HTTP du `MfaRecoveryCodesController`. Vérifie le câblage
 * DI (service mocké), les validations Zod et les sémantiques HTTP.
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/mfa-recovery-codes/mfa-recovery-codes.controller.ts`
 *
 * Ressources DB touchées : AUCUNE (service mocké).
 *
 * Migrations d'origine : 0019_channels_security
 */

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemDetailsFilter } from '../../../common/filters/problem-details.filter';
import { SessionGuard } from '../../../common/guards/session.guard';
import { MfaRecoveryCodesController } from './mfa-recovery-codes.controller';
import { MfaRecoveryCodesService } from './mfa-recovery-codes.service';

async function createTestApp(): Promise<INestApplication> {
  const svc = {
    listForUser: vi.fn(),
    generateForUser: vi.fn(),
  };

  const moduleRef = await Test.createTestingModule({
    controllers: [MfaRecoveryCodesController],
    providers: [{ provide: MfaRecoveryCodesService, useValue: svc }],
  })
    .overrideGuard(SessionGuard)
    .useValue({
      canActivate: (ctx: {
        switchToHttp: () => { getRequest: () => unknown };
      }) => {
        const req = ctx.switchToHttp().getRequest() as {
          context?: unknown;
        };
        req.context = {
          userId: 'user-uuid',
          sessionId: 's1',
          organizationIds: [],
        };
        return true;
      },
    })
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalFilters(
    new ProblemDetailsFilter(
      { get: () => 'test' } as never,
      { getDefaultLocale: () => 'fr', translateOrNull: () => null } as never,
    ),
  );
  await app.init();
  return app;
}

describe('MfaRecoveryCodesController (HTTP)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  it('GET /v1/me/mfa/recovery-codes retourne les métadonnées', async () => {
    const svc = app.get(MfaRecoveryCodesService);
    (svc.listForUser as ReturnType<typeof vi.fn>).mockResolvedValue({
      remaining: 7,
      total: 10,
      codes: [
        { id: 'c1', createdAt: '2026-06-01T10:00:00.000Z', usedAt: null },
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/v1/me/mfa/recovery-codes')
      .expect(200);

    expect(res.body.remaining).toBe(7);
    expect(res.body.total).toBe(10);
    expect(res.body.codes).toHaveLength(1);
  });

  it('POST /v1/me/mfa/recovery-codes retourne les 10 codes en clair', async () => {
    const svc = app.get(MfaRecoveryCodesService);
    (svc.generateForUser as ReturnType<typeof vi.fn>).mockResolvedValue(
      Array.from(
        { length: 10 },
        (_, i) => `A1B2C-${String(i).padStart(5, '0')}`,
      ),
    );

    const res = await request(app.getHttpServer())
      .post('/v1/me/mfa/recovery-codes')
      .send({ reason: 'Codes épuisés' })
      .expect(201);

    expect(res.body.codes).toHaveLength(10);
  });
});
