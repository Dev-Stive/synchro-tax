import { describe, expect, it, vi } from 'vitest';

import { AuthEmailService } from './auth-email.service.js';

describe('AuthEmailService new-device notification', () => {
  it('uses the browser and OS from the forwarded User-Agent', async () => {
    const emailGateway = {
      send: vi.fn().mockResolvedValue({
        status: 'sent',
        correlationId: 'correlation-id',
      }),
    };
    const i18n = {
      getSupportedLocales: () => ['en'],
      getDefaultLocale: () => 'en',
      translate: (key: string) => key,
    };
    const config = {
      get: () => 'https://guc.cm/',
    };
    const service = new AuthEmailService(
      emailGateway as never,
      i18n as never,
      config as never,
    );

    await service.sendNewDeviceNotification({
      to: 'amina@example.cm',
      locale: 'en',
      fullName: 'Amina Fotso',
      ipAddress: '203.0.113.7',
      userAgent:
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      activeSessions: 1,
    });

    expect(emailGateway.send).toHaveBeenCalledWith(
      expect.objectContaining({
        vars: expect.objectContaining({
          deviceName: 'Google Chrome 131 on Linux',
        }),
      }),
    );
  });
});

describe('AuthEmailService password reset code', () => {
  it('sends the verification code in the subject and on its own plain-text line', async () => {
    const emailGateway = {
      send: vi.fn().mockResolvedValue({
        status: 'sent',
        correlationId: 'correlation-id',
      }),
    };
    const i18n = {
      getSupportedLocales: () => ['en'],
      getDefaultLocale: () => 'en',
      translate: (
        key: string,
        _locale: string,
        params: Record<string, string>,
      ) => {
        if (key.endsWith('.subject')) {
          return `Your GUC security code: ${params.code}`;
        }
        if (key.endsWith('.plainText')) {
          return `Your GUC verification code is:\n${params.code}`;
        }
        return key;
      },
    };
    const config = {
      get: () => 'https://guc.cm/',
    };
    const service = new AuthEmailService(
      emailGateway as never,
      i18n as never,
      config as never,
    );

    await service.send({
      template: 'password-reset-code',
      to: 'amina@example.cm',
      locale: 'en',
      translationParams: { code: '004219', minutes: 10, firstName: 'Amina' },
      data: { code: '004219' },
    });

    expect(emailGateway.send).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Your GUC security code: 004219',
        text: 'Your GUC verification code is:\n004219',
      }),
    );
  });
});
