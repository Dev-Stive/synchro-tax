import { afterEach, describe, expect, it, vi } from 'vitest';

import { HealthController } from './health.controller';

describe('HealthController readiness', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps API readiness when only optional FastAPI services are unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );
    const pool = { query: vi.fn().mockResolvedValue({}) };
    const redis = { ping: vi.fn().mockResolvedValue(true) };
    const config = {
      get: vi.fn((key: string) => `http://${key}.invalid`),
    };
    const controller = new HealthController(
      pool as never,
      redis as never,
      config as never,
    );
    const response = { status: vi.fn() };

    const result = await controller.readiness(response as never);

    expect(result.status).toBe('degraded');
    expect(result.checks.filter((check) => !check.ok)).toHaveLength(4);
    expect(response.status).not.toHaveBeenCalled();
  });

  it('returns 503 when a critical database check fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200 }),
    );
    const pool = {
      query: vi.fn().mockRejectedValue(new Error('database down')),
    };
    const redis = { ping: vi.fn().mockResolvedValue(true) };
    const config = {
      get: vi.fn((key: string) => `http://${key}.invalid`),
    };
    const controller = new HealthController(
      pool as never,
      redis as never,
      config as never,
    );
    const response = { status: vi.fn() };

    const result = await controller.readiness(response as never);

    expect(result.status).toBe('down');
    expect(response.status).toHaveBeenCalledWith(503);
  });
});
