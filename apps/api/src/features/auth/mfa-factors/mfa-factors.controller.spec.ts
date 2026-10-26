/**
 * Rôle : Tests HTTP du `MfaFactorsController`. Vérifie le câblage DI
 * (service mocké), les validations Zod et les sémantiques HTTP.
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/mfa-factors/mfa-factors.controller.ts`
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
import { MfaFactorsController } from './mfa-factors.controller';
import { MfaFactorsService } from './mfa-factors.service';

async function createTestApp(): Promise<INestApplication> {
  const svc = {
    listForUser: vi.fn(),
    enrollTotp: vi.fn(),
    confirmTotp: vi.fn(),
    revoke: vi.fn(),
  };

  const moduleRef = await Test.createTestingModule({
    controllers: [MfaFactorsController],
    providers: [{ provide: MfaFactorsService, useValue: svc }],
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

const SAMPLE_FACTOR = {
  id: 'factor-1',
  kind: 'totp',
  label: 'Google Authenticator',
  confirmedAt: '2026-06-01T10:00:00.000Z',
  lastUsedAt: null,
  createdAt: '2026-06-01T09:55:00.000Z',
  revokedAt: null,
};

describe('MfaFactorsController (HTTP)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // GET /
  // ══════════════════════════════════════════════════════════════════════════

  it('GET /v1/me/mfa/factors retourne la liste', async () => {
    const svc = app.get(MfaFactorsService);
    (svc.listForUser as ReturnType<typeof vi.fn>).mockResolvedValue([
      SAMPLE_FACTOR,
    ]);

    const res = await request(app.getHttpServer())
      .get('/v1/me/mfa/factors')
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].kind).toBe('totp');
    expect(svc.listForUser).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      { includeRevoked: false },
    );
  });

  // ══════════════════════════════════════════════════════════════════════════
  // POST /
  // ══════════════════════════════════════════════════════════════════════════

  it('POST /v1/me/mfa/factors retourne secret + QR + codes (one-shot)', async () => {
    const svc = app.get(MfaFactorsService);
    (svc.enrollTotp as ReturnType<typeof vi.fn>).mockResolvedValue({
      factorId: 'factor-2',
      otpauthUri: 'otpauth://totp/GUC:u?secret=X&issuer=GUC',
      secret: 'SECRET32',
      recoveryCodes: ['A1B2C-3D4E5', 'F6G7H-8J9K0'],
    });

    const res = await request(app.getHttpServer())
      .post('/v1/me/mfa/factors')
      .send({ label: 'Google Authenticator' })
      .expect(201);

    expect(res.body.factorId).toBe('factor-2');
    expect(res.body.secret).toBe('SECRET32');
    expect(res.body.recoveryCodes).toHaveLength(2);
  });

  it('POST /v1/me/mfa/factors valide le body (label trop long → 400)', async () => {
    await request(app.getHttpServer())
      .post('/v1/me/mfa/factors')
      .send({ label: 'x'.repeat(200) })
      .expect(400);
  });

  // ══════════════════════════════════════════════════════════════════════════
  // POST /:id/confirm
  // ══════════════════════════════════════════════════════════════════════════

  it('POST /:id/confirm valide le code à 6 chiffres (code court → 400)', async () => {
    await request(app.getHttpServer())
      .post('/v1/me/mfa/factors/factor-1/confirm')
      .send({ code: '123' })
      .expect(400);
  });

  it('POST /:id/confirm retourne le facteur confirmé', async () => {
    const svc = app.get(MfaFactorsService);
    (svc.confirmTotp as ReturnType<typeof vi.fn>).mockResolvedValue(
      SAMPLE_FACTOR,
    );

    const res = await request(app.getHttpServer())
      .post('/v1/me/mfa/factors/factor-1/confirm')
      .send({ code: '123456' })
      .expect(200);

    expect(res.body.confirmedAt).not.toBeNull();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /:id
  // ══════════════════════════════════════════════════════════════════════════

  it('DELETE /:id révoque le facteur', async () => {
    const svc = app.get(MfaFactorsService);
    (svc.revoke as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...SAMPLE_FACTOR,
      revokedAt: '2026-06-15T10:00:00.000Z',
    });

    const res = await request(app.getHttpServer())
      .delete('/v1/me/mfa/factors/factor-1')
      .send({ reason: 'Téléphone perdu' })
      .expect(200);

    expect(res.body.revokedAt).not.toBeNull();
    expect(svc.revoke).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      'factor-1',
      { reason: 'Téléphone perdu' },
    );
  });
});
