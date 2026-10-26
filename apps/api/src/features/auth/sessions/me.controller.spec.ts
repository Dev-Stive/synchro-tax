/**
 * Rôle : Tests HTTP du `MeController`. Vérifie le câblage DI (services
 * mockés), les validations Zod et les sémantiques HTTP.
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/sessions/me.controller.ts`
 *   - `apps/api/src/features/auth/users/users.service.ts` (mocké)
 *   - `apps/api/src/features/auth/sessions/sessions.service.ts` (mocké)
 *
 * Ressources DB touchées : AUCUNE (services mockés).
 *
 * À respecter :
 *   - Chaque test crée un module Nest isolé (`beforeEach`).
 *   - `overrideGuard(SessionGuard)` injecte un contexte minimal
 *     (`userId`, `sessionId`) — pas de DB.
 *   - `supertest` sur l'adaptateur Express pour valider le HTTP réel.
 *
 * Migrations d'origine : 0002_identity
 */

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemDetailsFilter } from '../../../common/filters/problem-details.filter';
import { SessionGuard } from '../../../common/guards/session.guard';
import { UsersService } from '../users/users.service';
import { MeController } from './me.controller';
import { SessionsService } from './sessions.service';

/**
 * Fabrique une app Nest minimale : contrôleur + services mocked.
 * `SessionGuard` est overridé pour injecter un contexte minimal.
 */
async function createTestApp(): Promise<INestApplication> {
  const users = {
    findById: vi.fn(),
    update: vi.fn(),
  };
  const sessions = {
    listForUser: vi.fn(),
    revokeSession: vi.fn(),
    revokeAllExceptCurrent: vi.fn(),
  };

  const moduleRef = await Test.createTestingModule({
    controllers: [MeController],
    providers: [
      { provide: UsersService, useValue: users },
      { provide: SessionsService, useValue: sessions },
    ],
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
          sessionId: 'current-session',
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

/** Session de test minimale. */
const SAMPLE_SESSION = {
  id: 'session-1',
  ipAddress: '203.0.113.7',
  userAgent: 'Mozilla/5.0',
  createdAt: '2026-06-01T10:00:00.000Z',
  lastSeenAt: '2026-06-02T10:00:00.000Z',
  expiresAt: '2026-07-01T10:00:00.000Z',
  revokedAt: null,
  revocationReason: null,
  deviceId: null,
  isCurrent: true,
};

describe('MeController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/me
  // ══════════════════════════════════════════════════════════════════════════

  it('GET /v1/me retourne le profil', async () => {
    const users = app.get(UsersService);
    (users.findById as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'user-uuid',
      fullName: 'Amina Fotso',
      email: 'amina@example.cm',
      status: 'active',
      locale: 'fr',
    });

    const res = await request(app.getHttpServer()).get('/v1/me').expect(200);

    expect(res.body.id).toBe('user-uuid');
    expect(users.findById).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-uuid' }),
      'user-uuid',
    );
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /v1/me
  // ══════════════════════════════════════════════════════════════════════════

  it('PATCH /v1/me valide le body (champ inconnu rejeté)', async () => {
    await request(app.getHttpServer())
      .patch('/v1/me')
      .send({ status: 'disabled' }) // status interdit en self-service
      .expect(400);
  });

  it('PATCH /v1/me met à jour le profil', async () => {
    const users = app.get(UsersService);
    (users.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'user-uuid',
      fullName: 'Amina F.',
      status: 'active',
      locale: 'fr',
    });

    const res = await request(app.getHttpServer())
      .patch('/v1/me')
      .send({ fullName: 'Amina F.' })
      .expect(200);

    expect(res.body.fullName).toBe('Amina F.');
  });

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/me/sessions
  // ══════════════════════════════════════════════════════════════════════════

  it('GET /v1/me/sessions retourne la liste avec isCurrent', async () => {
    const sessions = app.get(SessionsService);
    (sessions.listForUser as ReturnType<typeof vi.fn>).mockResolvedValue([
      SAMPLE_SESSION,
    ]);

    const res = await request(app.getHttpServer())
      .get('/v1/me/sessions')
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].isCurrent).toBe(true);
    expect(sessions.listForUser).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      { includeRevoked: false },
      'current-session',
    );
  });

  it('GET /v1/me/sessions transmet includeRevoked=true', async () => {
    const sessions = app.get(SessionsService);
    (sessions.listForUser as ReturnType<typeof vi.fn>).mockResolvedValue([]);

    await request(app.getHttpServer())
      .get('/v1/me/sessions')
      .query({ includeRevoked: 'true' })
      .expect(200);

    expect(sessions.listForUser).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      { includeRevoked: true },
      'current-session',
    );
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /v1/me/sessions
  // ══════════════════════════════════════════════════════════════════════════

  it('DELETE /v1/me/sessions révoque les autres sessions', async () => {
    const sessions = app.get(SessionsService);
    (
      sessions.revokeAllExceptCurrent as ReturnType<typeof vi.fn>
    ).mockResolvedValue({ revoked: 3 });

    const res = await request(app.getHttpServer())
      .delete('/v1/me/sessions')
      .expect(200);

    expect(res.body.revoked).toBe(3);
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /v1/me/sessions/:id
  // ══════════════════════════════════════════════════════════════════════════

  it('DELETE /v1/me/sessions/:id révoque une session', async () => {
    const sessions = app.get(SessionsService);
    (sessions.revokeSession as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...SAMPLE_SESSION,
      revokedAt: '2026-06-15T10:00:00.000Z',
      revocationReason: 'user_logout',
    });

    const res = await request(app.getHttpServer())
      .delete('/v1/me/sessions/other-session')
      .send({ reason: 'user_logout' })
      .expect(200);

    expect(res.body.revokedAt).not.toBeNull();
    expect(sessions.revokeSession).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      'other-session',
      { reason: 'user_logout' },
      'current-session',
    );
  });

  it('DELETE /v1/me/sessions/:id valide le motif (min 3 chars)', async () => {
    await request(app.getHttpServer())
      .delete('/v1/me/sessions/x')
      .send({ reason: 'ab' })
      .expect(400);
  });
});
