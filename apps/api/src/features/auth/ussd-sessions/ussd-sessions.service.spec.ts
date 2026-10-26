/**
 * Rôle : Tests unitaires de `UssdSessionsService`. Repository + users +
 * PasswordService mockés — aucune connexion DB.
 *
 * Vérifie :
 *   - `processWebhook` crée une session si absente (état `start`)
 *   - retry télécom idempotent (même `state + input` dans 30 s)
 *   - machine à états : start → main_menu → awaiting_pin → authenticated
 *   - max 3 tentatives PIN → fermeture
 *   - clôture par choix `0` → `endSession: true`
 *   - `msisdn` jamais utilisé en clair après hash
 *   - réponse toujours ≤ 182 chars
 *   - `processWebhook` ne throw jamais (fallback `endSession: true`)
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/ussd-sessions/ussd-sessions.service.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0019_channels_security
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import type { UssdSessionRow } from './ussd-sessions.repository';
import { UssdSessionsService } from './ussd-sessions.service';

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

function makeSession(overrides: Partial<UssdSessionRow> = {}): UssdSessionRow {
  return {
    id: 'session-uuid',
    countryCode: 'CM',
    shortcode: '*123#',
    operatorSessionId: 'op-session-1',
    msisdnHash: 'hash-hex-64',
    userId: 'user-uuid',
    state: 'start',
    context: { resolvedUserId: 'user-uuid' },
    createdAt: new Date('2026-06-01T10:00:00Z'),
    lastActivityAt: new Date('2026-06-01T10:00:00Z'),
    expiresAt: new Date('2026-06-01T10:05:00Z'),
    closedAt: null,
    ...overrides,
  };
}

/** Utilisateur résolu, mock minimal. */
function makeUserRow() {
  return {
    id: 'user-uuid',
    fullName: 'Amina Fotso',
    email: 'amina@example.cm',
    emailVerifiedAt: new Date(),
    phoneE164: '+237655000000',
    phoneVerifiedAt: new Date(),
    passwordHash: '$argon2id$hashed',
    status: 'active' as const,
    locale: 'fr',
    failedLoginCount: 0,
    lockedUntil: null,
    lastLoginAt: null,
    passwordChangedAt: null,
    anonymizedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    identityProvider: null,
    identitySubject: null,
  };
}

describe('UssdSessionsService', () => {
  let repo: ReturnType<typeof makeRepo>;
  let usersRepo: ReturnType<typeof makeUsersRepo>;
  let password: ReturnType<typeof makePassword>;
  let service: UssdSessionsService;

  function makeRepo() {
    return {
      findActiveByOperatorSession: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
      updateState: vi.fn(),
      close: vi.fn(),
      deleteExpired: vi.fn(),
    };
  }

  function makeUsersRepo() {
    return {
      findById: vi.fn(),
      findByPhone: vi.fn(),
    };
  }

  function makePassword() {
    return {
      hash: vi.fn(),
      verify: vi.fn(),
      validate: vi.fn(),
    };
  }

  function makeConfig() {
    return {
      get: vi.fn().mockReturnValue('0123456789abcdef0123456789abcdef'),
    };
  }

  beforeEach(() => {
    repo = makeRepo();
    usersRepo = makeUsersRepo();
    password = makePassword();
    service = new UssdSessionsService(
      repo as never,
      usersRepo as never,
      password as never,
      makeConfig() as never,
    );
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Création + start
  // ══════════════════════════════════════════════════════════════════════════

  it('crée une session si absente et affiche le menu (user connu)', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(null);
    usersRepo.findByPhone.mockResolvedValue(makeUserRow());
    repo.create.mockResolvedValue(makeSession({ state: 'start' }));
    usersRepo.findById.mockResolvedValue(makeUserRow());
    repo.updateState.mockResolvedValue(makeSession({ state: 'main_menu' }));

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '',
    });

    expect(repo.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        countryCode: 'CM',
        shortcode: '*123#',
        operatorSessionId: 'op-session-1',
        userId: 'user-uuid',
        state: 'start',
      }),
    );
    expect(result.response).toContain('Bienvenue sur GUC');
    expect(result.endSession).toBe(false);
  });

  it('refuse (endSession=true) si MSISDN inconnu', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(null);
    usersRepo.findByPhone.mockResolvedValue(null);
    repo.create.mockResolvedValue(makeSession({ state: 'start', context: {} }));
    usersRepo.findById.mockResolvedValue(null);

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237699000000',
      input: '',
    });

    expect(result.endSession).toBe(true);
    expect(result.response).toContain('pas encore enregistré');
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Machine à états
  // ══════════════════════════════════════════════════════════════════════════

  it('main_menu : choix "1" → awaiting_pin', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({ state: 'main_menu' }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    repo.updateState.mockResolvedValue(makeSession({ state: 'awaiting_pin' }));

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '1',
    });

    expect(repo.updateState).toHaveBeenCalledWith(
      expect.anything(),
      'session-uuid',
      'awaiting_pin',
      expect.objectContaining({ pinAttempts: 0 }),
    );
    expect(result.response).toContain('code PIN');
  });

  it('awaiting_pin : PIN valide → authenticated', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({
        state: 'awaiting_pin',
        context: { resolvedUserId: 'user-uuid', pinAttempts: 0 },
      }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(true);
    repo.updateState.mockResolvedValue(makeSession({ state: 'authenticated' }));

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '1234',
    });

    expect(repo.updateState).toHaveBeenCalledWith(
      expect.anything(),
      'session-uuid',
      'authenticated',
      expect.objectContaining({ pinAttempts: 0 }),
    );
    expect(result.response).toContain('Bienvenue Amina');
  });

  it('awaiting_pin : PIN invalide → réessai (compteur +1)', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({
        state: 'awaiting_pin',
        context: { resolvedUserId: 'user-uuid', pinAttempts: 0 },
      }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(false);
    repo.updateState.mockResolvedValue(makeSession({ state: 'awaiting_pin' }));

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '0000',
    });

    expect(repo.updateState).toHaveBeenCalledWith(
      expect.anything(),
      'session-uuid',
      'awaiting_pin',
      expect.objectContaining({ pinAttempts: 1 }),
    );
    expect(result.response).toContain('Tentative 1/3');
  });

  it('awaiting_pin : 3ᵉ échec → fermeture (endSession: true)', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({
        state: 'awaiting_pin',
        context: { resolvedUserId: 'user-uuid', pinAttempts: 2 },
      }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(false);
    repo.close.mockResolvedValue(makeSession());

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '0000',
    });

    expect(repo.close).toHaveBeenCalledWith(expect.anything(), 'session-uuid');
    expect(result.endSession).toBe(true);
    expect(result.response).toContain('3 échecs');
  });

  it('choix "0" depuis main_menu → done + endSession', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({ state: 'main_menu' }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    repo.close.mockResolvedValue(makeSession());

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '0',
    });

    expect(result.endSession).toBe(true);
    expect(result.response).toContain('bientôt');
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Idempotence
  // ══════════════════════════════════════════════════════════════════════════

  it('retry télécom : même (state, input) dans 30 s → réponse cachée', async () => {
    const inputHash = 'cached-hash';
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({
        state: 'main_menu',
        context: {
          lastInputHash: inputHash,
          lastResponse: 'Réponse cachée',
          lastProcessedAt: Date.now() - 5_000, // 5 s
        },
      }),
    );

    // Force le même hash (en pratique le service recalcule)
    const spy = vi
      .spyOn(
        service as unknown as { computeInputHash: () => string },
        'computeInputHash',
      )
      .mockReturnValue(inputHash);

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '1',
    });

    expect(result.response).toBe('Réponse cachée');
    expect(repo.updateState).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('hors fenêtre 30 s → re-traitement', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({
        state: 'main_menu',
        context: {
          lastInputHash: 'old-hash',
          lastResponse: 'Ancienne réponse',
          lastProcessedAt: Date.now() - 60_000, // 60 s
        },
      }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    repo.updateState.mockResolvedValue(makeSession({ state: 'awaiting_pin' }));

    await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '1',
    });

    expect(repo.updateState).toHaveBeenCalled();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Sécurité / robustesse
  // ══════════════════════════════════════════════════════════════════════════

  it('msisdn brut jamais persisté (seul hash)', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(null);
    usersRepo.findByPhone.mockResolvedValue(null);
    repo.create.mockResolvedValue(makeSession({ state: 'start', context: {} }));
    usersRepo.findById.mockResolvedValue(null);

    await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '',
    });

    const callArgs = repo.create.mock.calls[0][1];
    expect(callArgs.msisdnHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(callArgs)).not.toContain('+237655000000');
  });

  it('processWebhook ne throw jamais (fallback endSession: true)', async () => {
    repo.findActiveByOperatorSession.mockRejectedValue(new Error('DB down'));

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '',
    });

    expect(result.endSession).toBe(true);
    expect(result.response).toContain('indisponible');
  });

  it('réponse toujours ≤ 182 caractères', async () => {
    repo.findActiveByOperatorSession.mockResolvedValue(
      makeSession({ state: 'help', context: { resolvedUserId: 'user-uuid' } }),
    );
    usersRepo.findById.mockResolvedValue(makeUserRow());
    repo.close.mockResolvedValue(makeSession());

    const result = await service.processWebhook(makeCtx(), {
      countryCode: 'CM',
      shortcode: '*123#',
      operatorSessionId: 'op-session-1',
      msisdn: '+237655000000',
      input: '',
    });

    expect(result.response.length).toBeLessThanOrEqual(182);
  });
});
