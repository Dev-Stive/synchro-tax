/**
 * Rôle : Tests HTTP du `DevicesController`. Vérifie :
 *   - câblage DI (service mocké), sérialisation JSON
 *   - sémantique HTTP (201, 200, 404, 409, 400)
 *   - absence de `pushTokenReference` dans toutes les réponses
 *   - `isCurrent` / `activeSessionsCount` / `ageInDays` présents
 *   - bulk delete → `{ revokedDevices, revokedSessions }`
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/devices/devices.controller.ts`
 *
 * Ressources DB touchées : AUCUNE (service mocké).
 *
 * Migrations d’origine : 0002_identity, 0019_channels_security
 */

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemDetailsFilter } from '../../../common/filters/problem-details.filter';
import { SessionGuard } from '../../../common/guards/session.guard';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';

async function createTestApp(): Promise<INestApplication> {
  const svc = {
    listForUser: vi.fn(),
    register: vi.fn(),
    update: vi.fn(),
    heartbeat: vi.fn(),
    revoke: vi.fn(),
    revokeAllExceptCurrent: vi.fn(),
  };

  const moduleRef = await Test.createTestingModule({
    controllers: [DevicesController],
    providers: [{ provide: DevicesService, useValue: svc }],
  })
    .overrideGuard(SessionGuard)
    .useValue({
      canActivate: (ctx: {
        switchToHttp: () => { getRequest: () => unknown };
      }) => {
        const req = ctx.switchToHttp().getRequest() as { context?: unknown };
        req.context = {
          userId: 'user-uuid',
          sessionId: 'session-1',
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

const SAMPLE_DEVICE = {
  id: 'device-1',
  platform: 'android',
  label: 'Téléphone perso',
  appVersion: '1.4.2',
  pushEnabled: true,
  isCurrent: true,
  activeSessionsCount: 2,
  ageInDays: 45,
  createdAt: '2026-05-01T10:00:00.000Z',
  lastSeenAt: '2026-06-01T10:00:00.000Z',
  revokedAt: null,
};

describe('DevicesController (HTTP)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // GET /
  // ══════════════════════════════════════════════════════════════════════════

  it('GET /v1/me/devices retourne la liste enrichie', async () => {
    const svc = app.get(DevicesService);
    (svc.listForUser as ReturnType<typeof vi.fn>).mockResolvedValue([
      SAMPLE_DEVICE,
    ]);

    const res = await request(app.getHttpServer())
      .get('/v1/me/devices')
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].isCurrent).toBe(true);
    expect(res.body[0].activeSessionsCount).toBe(2);
    expect(res.body[0].ageInDays).toBe(45);
    expect(res.body[0].pushEnabled).toBe(true);
    expect(res.body[0]).not.toHaveProperty('pushTokenReference');
  });

  it('GET / transmet platform=ios', async () => {
    const svc = app.get(DevicesService);
    (svc.listForUser as ReturnType<typeof vi.fn>).mockResolvedValue([]);

    await request(app.getHttpServer())
      .get('/v1/me/devices')
      .query({ platform: 'ios' })
      .expect(200);

    expect(svc.listForUser).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      { includeRevoked: false, platform: 'ios' },
      'session-1',
    );
  });

  it('GET / rejette une platform inconnue (400)', async () => {
    await request(app.getHttpServer())
      .get('/v1/me/devices')
      .query({ platform: 'linux' })
      .expect(400);
  });

  // ══════════════════════════════════════════════════════════════════════════
  // POST /
  // ══════════════════════════════════════════════════════════════════════════

  it('POST crée et retourne 201', async () => {
    const svc = app.get(DevicesService);
    (svc.register as ReturnType<typeof vi.fn>).mockResolvedValue(SAMPLE_DEVICE);

    const res = await request(app.getHttpServer())
      .post('/v1/me/devices')
      .send({ platform: 'android', label: 'Téléphone perso' })
      .expect(201);

    expect(res.body.id).toBe('device-1');
    expect(res.body).not.toHaveProperty('pushTokenReference');
  });

  it('POST retourne 409 si la limite est atteinte', async () => {
    const svc = app.get(DevicesService);
    (svc.register as ReturnType<typeof vi.fn>).mockImplementation(() => {
      const { ConflictException } = require('@nestjs/common');
      throw new ConflictException({
        type: 'https://guc.cm/errors/auth-device-limit-reached',
        title: 'Limite d’appareils atteinte',
        status: 409,
        code: 'auth.device_limit_reached',
      });
    });

    const res = await request(app.getHttpServer())
      .post('/v1/me/devices')
      .send({ platform: 'android' })
      .expect(409);

    expect(res.body.code).toBe('auth.device_limit_reached');
  });

  it('POST rejette une platform invalide (400)', async () => {
    await request(app.getHttpServer())
      .post('/v1/me/devices')
      .send({ platform: 'linux' })
      .expect(400);
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /:id
  // ══════════════════════════════════════════════════════════════════════════

  it('PATCH met à jour la config', async () => {
    const svc = app.get(DevicesService);
    (svc.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...SAMPLE_DEVICE,
      label: 'Téléphone pro',
    });

    const res = await request(app.getHttpServer())
      .patch('/v1/me/devices/device-1')
      .send({ label: 'Téléphone pro' })
      .expect(200);

    expect(res.body.label).toBe('Téléphone pro');
  });

  it('PATCH rejette platform (immuable — champ inconnu)', async () => {
    await request(app.getHttpServer())
      .patch('/v1/me/devices/device-1')
      .send({ platform: 'ios' })
      .expect(400);
  });

  it('PATCH retourne 404 si introuvable', async () => {
    const svc = app.get(DevicesService);
    (svc.update as ReturnType<typeof vi.fn>).mockImplementation(() => {
      const { NotFoundException } = require('@nestjs/common');
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Appareil introuvable',
        status: 404,
        code: 'device.not_found',
      });
    });

    const res = await request(app.getHttpServer())
      .patch('/v1/me/devices/device-x')
      .send({ label: 'X' })
      .expect(404);

    expect(res.body.code).toBe('device.not_found');
  });

  // ══════════════════════════════════════════════════════════════════════════
  // POST /:id/heartbeat
  // ══════════════════════════════════════════════════════════════════════════

  it('POST /:id/heartbeat retourne l’état actualisé', async () => {
    const svc = app.get(DevicesService);
    (svc.heartbeat as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...SAMPLE_DEVICE,
      lastSeenAt: '2026-06-15T10:00:00.000Z',
    });

    const res = await request(app.getHttpServer())
      .post('/v1/me/devices/device-1/heartbeat')
      .send({})
      .expect(200);

    expect(res.body.lastSeenAt).toBe('2026-06-15T10:00:00.000Z');
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /:id
  // ══════════════════════════════════════════════════════════════════════════

  it('DELETE /:id révoque et retourne 200', async () => {
    const svc = app.get(DevicesService);
    (svc.revoke as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...SAMPLE_DEVICE,
      revokedAt: '2026-06-15T10:00:00.000Z',
    });

    const res = await request(app.getHttpServer())
      .delete('/v1/me/devices/device-1')
      .send({ reason: 'Téléphone perdu' })
      .expect(200);

    expect(res.body.revokedAt).not.toBeNull();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE / (bulk)
  // ══════════════════════════════════════════════════════════════════════════

  it('DELETE / révoque tout sauf le device courant', async () => {
    const svc = app.get(DevicesService);
    (svc.revokeAllExceptCurrent as ReturnType<typeof vi.fn>).mockResolvedValue({
      revokedDevices: 3,
      revokedSessions: 5,
    });

    const res = await request(app.getHttpServer())
      .delete('/v1/me/devices')
      .send({ reason: 'Perte de plusieurs appareils' })
      .expect(200);

    expect(res.body.revokedDevices).toBe(3);
    expect(res.body.revokedSessions).toBe(5);
  });

  it('DELETE / retourne 400 si l’appareil courant est inconnu', async () => {
    const svc = app.get(DevicesService);
    (svc.revokeAllExceptCurrent as ReturnType<typeof vi.fn>).mockImplementation(
      () => {
        const { BadRequestException } = require('@nestjs/common');
        throw new BadRequestException({
          type: 'https://guc.cm/errors/auth-device-current-unknown',
          title: 'Appareil courant inconnu',
          status: 400,
          code: 'auth.device_current_unknown',
        });
      },
    );

    const res = await request(app.getHttpServer())
      .delete('/v1/me/devices')
      .send({})
      .expect(400);

    expect(res.body.code).toBe('auth.device_current_unknown');
  });
});
