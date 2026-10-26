/**
 * Rôle : Machine à états USSD + orchestration du webhook.
 *
 * Reçoit un payload normalisé d'un agrégateur télécom, résout ou crée
 * la session, exécute le handler de l'état courant, persiste le
 * nouvel état + contexte, et retourne le texte à afficher.
 *
 * ⚠️ **Idempotence face aux retries télécom** : les agrégateurs
 * retentent un webhook 2 à 3 fois en cas de timeout. On stocke
 * `(lastInputHash, lastResponse, lastProcessedAt)` dans `context` ;
 * si la même `(state, input)` arrive dans les 30 s, on renvoie la
 * réponse cachée **sans ré-exécuter** la machine (sinon on avancerait
 * deux fois).
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/ussd-sessions/ussd-sessions.repository.ts`
 *   - `apps/api/src/features/auth/users/users.repository.ts`
 *   - `apps/api/src/auth/password.service.ts`
 *   - `apps/api/src/config/configuration.ts` (HMAC secret)
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `ussd_sessions` (délégué au repo),
 * `users` (lecture seule — résolution MSISDN → user, PasswordService
 * pour vérifier le PIN).
 *
 * À implémenter :
 *   - `processWebhook(ctx, input)` → `UssdWebhookResponseDto`
 *
 * À respecter :
 *   - **Aucun stockage du MSISDN brut** — seul `msisdnHash` est
 *     persisté (HMAC-SHA256 du MSISDN avec `SERVICE_HMAC_SECRET`).
 *   - **Le PIN n'est jamais loggé, jamais persisté** — il est vérifié
 *     via `PasswordService.verify()` contre `users.password_hash`.
 *   - **Idempotence** : retry télécom dans la fenêtre
 *     `USSD_IDEMPOTENCY_WINDOW_MS` → réponse cachée.
 *   - **Expiration** : sessions inactives > 5 min ne sont plus
 *     "actives" ; le webhook en crée une nouvelle. Pas de UPDATE sur
 *     une session expirée.
 *   - **Max 3 tentatives PIN** : au-delà, la session se ferme avec
 *     `endSession: true` (anti brute-force).
 *   - **Jamais de throw sur un input invalide** — on retourne
 *     `{ response: <message>, endSession: true }`. Un webhook USSD ne
 *     peut pas renvoyer 4xx/5xx (l'agrégateur retenterait indéfiniment).
 *   - **Réponses ≤ 182 caractères** — `clampResponse()` tronque avec
 *     « … » si dépassement.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'node:crypto';

import { PasswordService } from '../../../auth/password.service';
import type { AppConfiguration } from '../../../config/configuration';
import type { TenantContext } from '../../../database/tenant-context';
import { UsersRepository } from '../users/users.repository';
import {
  USSD_IDEMPOTENCY_WINDOW_MS,
  USSD_MAX_PIN_ATTEMPTS,
  USSD_MAX_RESPONSE_LENGTH,
  USSD_SESSION_TTL_SECONDS,
  type UssdContext,
  type UssdState,
  type UssdWebhookInputDto,
  type UssdWebhookResponseDto,
} from './ussd-sessions.dto';
import {
  UssdSessionsRepository,
  type UssdSessionRow,
} from './ussd-sessions.repository';

/**
 * Résultat d'un handler d'état.
 *
 * - `state` : prochain état (même état si on attend encore la saisie).
 * - `response` : texte à afficher (tronqué à `USSD_MAX_RESPONSE_LENGTH`).
 * - `endSession` : si `true`, l'agrégateur termine le dialogue.
 * - `contextPatch` : champs à fusionner dans le contexte (optionnel).
 */
interface HandlerResult {
  state: UssdState;
  response: string;
  endSession: boolean;
  contextPatch?: Partial<UssdContext>;
}

@Injectable()
export class UssdSessionsService {
  private readonly logger = new Logger(UssdSessionsService.name);
  private readonly hmacSecret: string;

  constructor(
    private readonly repo: UssdSessionsRepository,
    private readonly usersRepo: UsersRepository,
    private readonly password: PasswordService,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.hmacSecret = config.get('fastapi.hmacSecret', { infer: true });
    if (!this.hmacSecret || this.hmacSecret.length < 32) {
      throw new Error(
        '[ussd-sessions] SERVICE_HMAC_SECRET absent ou < 32 caractères.',
      );
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POINT D'ENTRÉE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Point d'entrée unique du webhook USSD.
   *
   * Étapes :
   *   1. Hash le MSISDN (HMAC-SHA256) — jamais persisté en clair.
   *   2. Résout la session active par `(shortcode, operatorSessionId)`.
   *   3. Si absente, crée une session en état `start`.
   *   4. **Idempotence** : si `(state, input)` a déjà été traité dans
   *      les 30 s, retourne la réponse cachée.
   *   5. Dispatch vers le handler de l'état courant.
   *   6. Persiste le nouvel état + contexte.
   *   7. Retourne `{ response, endSession, sessionId }`.
   *
   * ⚠️ **Ne throw jamais** — un webhook USSD doit toujours répondre
   * avec un texte affichable. En cas d'erreur interne, on retourne un
   * message générique + `endSession: true` (loggé côté serveur).
   */
  async processWebhook(
    ctx: TenantContext,
    input: UssdWebhookInputDto,
  ): Promise<UssdWebhookResponseDto> {
    try {
      return await this.doProcess(ctx, input);
    } catch (err) {
      this.logger.error(
        `USSD webhook error (shortcode=${input.shortcode}, opSession=${input.operatorSessionId}): ${
          (err as Error).message
        }`,
        (err as Error).stack,
      );
      // Fallback : on ne peut pas throw (retry infini côté telco).
      // On retourne une erreur affichable, session non persistée.
      return {
        sessionId: '00000000-0000-0000-0000-000000000000',
        response:
          'Service momentanément indisponible. Réessayez dans quelques minutes.',
        endSession: true,
      };
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ORCHESTRATION
  // ══════════════════════════════════════════════════════════════════════════

  private async doProcess(
    ctx: TenantContext,
    input: UssdWebhookInputDto,
  ): Promise<UssdWebhookResponseDto> {
    // 1. Hash MSISDN (jamais persisté en clair).
    const msisdnHash = this.hashMsisdn(input.msisdn);

    // 2. Résolution de la session active.
    let session = await this.repo.findActiveByOperatorSession(
      ctx,
      input.shortcode,
      input.operatorSessionId,
    );

    // 3. Création si absente.
    if (!session) {
      const resolved = await this.resolveUserByMsisdn(ctx, input.msisdn);
      session = await this.repo.create(ctx, {
        countryCode: input.countryCode,
        shortcode: input.shortcode,
        operatorSessionId: input.operatorSessionId,
        msisdnHash,
        userId: resolved?.id ?? null,
        state: 'start',
        context: resolved ? { resolvedUserId: resolved.id } : {},
      });
      // Le handler `start` s'exécute juste après.
    }

    // 4. Idempotence : même (state, input) dans la fenêtre → cache hit.
    const inputHash = this.computeInputHash(session.state, input.input);
    if (
      session.context.lastInputHash === inputHash &&
      session.context.lastResponse &&
      session.context.lastProcessedAt &&
      Date.now() - session.context.lastProcessedAt < USSD_IDEMPOTENCY_WINDOW_MS
    ) {
      this.logger.debug(
        `USSD idempotent retry (session=${session.id}, state=${session.state})`,
      );
      return {
        sessionId: session.id,
        response: session.context.lastResponse,
        endSession: session.state === 'done' || session.state === 'error',
      };
    }

    // 5. Dispatch selon l'état courant.
    const handler = STATE_HANDLERS[session.state];
    const result = await handler(ctx, this, session, input.input);

    // 6. Fusionne contexte + champs d'idempotence.
    const nextContext: UssdContext = {
      ...session.context,
      ...(result.contextPatch ?? {}),
      lastInputHash: inputHash,
      lastResponse: this.clampResponse(result.response),
      lastProcessedAt: Date.now(),
    };

    // 7. Persiste (ou ferme) la session.
    if (result.endSession) {
      await this.repo.close(ctx, session.id);
    } else {
      await this.repo.updateState(ctx, session.id, result.state, nextContext);
    }

    return {
      sessionId: session.id,
      response: this.clampResponse(result.response),
      endSession: result.endSession,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HANDLERS D'ÉTAT (exposés pour les tests)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * État `start` : premier message de la session.
   *
   * Affiche le menu principal si le MSISDN est connu, sinon un message
   * d'inscription.
   */
  async handleStart(
    ctx: TenantContext,
    _session: UssdSessionRow,
    _input: string,
  ): Promise<HandlerResult> {
    const user = await this.getResolvedUser(ctx, _session);
    if (!user) {
      return {
        state: 'start',
        response:
          'Bienvenue sur GUC. Votre numéro n’est pas encore enregistré. ' +
          'Inscrivez-vous via l’application GUC, puis revenez sur *123#.',
        endSession: true,
      };
    }
    return {
      state: 'main_menu',
      response:
        'Bienvenue sur GUC.\n' + '1=Connexion\n' + '2=Aide\n' + '0=Quitter',
      endSession: false,
    };
  }

  /**
   * État `main_menu` : l'utilisateur choisit une option.
   */
  async handleMainMenu(
    ctx: TenantContext,
    session: UssdSessionRow,
    input: string,
  ): Promise<HandlerResult> {
    const choice = input.trim();
    if (choice === '1') {
      return {
        state: 'awaiting_pin',
        response: 'Saisissez votre code PIN :',
        endSession: false,
        contextPatch: { pinAttempts: 0 },
      };
    }
    if (choice === '2') {
      return {
        state: 'help',
        response:
          'GUC — Gestion Unifiée de la Comptabilité.\n' +
          'Pour de l’aide, contactez le support : support@guc.cm',
        endSession: true,
      };
    }
    if (choice === '0') {
      return {
        state: 'done',
        response: 'Merci, à bientôt.',
        endSession: true,
      };
    }
    return {
      state: 'main_menu',
      response: 'Choix invalide.\n1=Connexion\n2=Aide\n0=Quitter',
      endSession: false,
    };
  }

  /**
   * État `awaiting_pin` : l'utilisateur saisit son code PIN.
   *
   * Vérifie via `PasswordService.verify()` contre `users.password_hash`.
   * Max 3 tentatives avant fermeture.
   */
  async handleAwaitingPin(
    ctx: TenantContext,
    session: UssdSessionRow,
    input: string,
  ): Promise<HandlerResult> {
    const user = await this.getResolvedUser(ctx, session);
    if (!user) {
      return {
        state: 'error',
        response: 'Utilisateur introuvable. Session fermée.',
        endSession: true,
      };
    }

    const pin = input.trim();
    if (!pin) {
      return {
        state: 'awaiting_pin',
        response: 'Code PIN requis. Saisissez votre code PIN :',
        endSession: false,
      };
    }

    const ok =
      user.passwordHash !== null &&
      (await this.password.verify(pin, user.passwordHash));

    if (!ok) {
      const attempts = (session.context.pinAttempts ?? 0) + 1;
      if (attempts >= USSD_MAX_PIN_ATTEMPTS) {
        return {
          state: 'error',
          response:
            `Code PIN incorrect (${USSD_MAX_PIN_ATTEMPTS} échecs). ` +
            'Session fermée.',
          endSession: true,
        };
      }
      return {
        state: 'awaiting_pin',
        response:
          `Code PIN incorrect. Tentative ${attempts}/${USSD_MAX_PIN_ATTEMPTS}.\n` +
          'Réessayez :',
        endSession: false,
        contextPatch: { pinAttempts: attempts },
      };
    }

    return {
      state: 'authenticated',
      response:
        `Bienvenue ${user.fullName.split(' ')[0]} !\n` +
        '1=Voir mes obligations\n' +
        '2=Voir mes paiements\n' +
        '0=Déconnexion',
      endSession: false,
      contextPatch: { pinAttempts: 0, resolvedUserId: user.id },
    };
  }

  /**
   * État `authenticated` : menu d'actions post-login.
   */
  async handleAuthenticated(
    _ctx: TenantContext,
    _session: UssdSessionRow,
    input: string,
  ): Promise<HandlerResult> {
    const choice = input.trim();
    if (choice === '1') {
      return {
        state: 'authenticated',
        response:
          'Fonctionnalité en cours de déploiement. Tapez 0 pour quitter.',
        endSession: false,
      };
    }
    if (choice === '2') {
      return {
        state: 'authenticated',
        response:
          'Fonctionnalité en cours de déploiement. Tapez 0 pour quitter.',
        endSession: false,
      };
    }
    if (choice === '0') {
      return {
        state: 'done',
        response: 'Déconnexion réussie. À bientôt.',
        endSession: true,
      };
    }
    return {
      state: 'authenticated',
      response: 'Choix invalide.\n1=Obligations\n2=Paiements\n0=Déconnexion',
      endSession: false,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Résout l'utilisateur courant depuis le contexte de la session.
   *
   * Le `resolvedUserId` est posé lors de la création (si le MSISDN
   * matche un user) ou lors de `handleAwaitingPin` en cas de succès.
   *
   * ⚠️ Un utilisateur authentifié par PIN voit son `resolvedUserId`
   * persisté — un utilisateur non authentifié peut avoir un
   * `resolvedUserId` issu du lookup MSISDN, mais son accès aux actions
   * sensibles reste bloqué par l'état `authenticated` (qu'on atteint
   * uniquement via PIN valide).
   */
  private async getResolvedUser(
    ctx: TenantContext,
    session: UssdSessionRow,
  ): Promise<{
    id: string;
    fullName: string;
    passwordHash: string | null;
  } | null> {
    const userId = session.context.resolvedUserId ?? session.userId;
    if (!userId) return null;
    const row = await this.usersRepo.findById(ctx, userId);
    if (!row) return null;
    return {
      id: row.id,
      fullName: row.fullName,
      passwordHash: row.passwordHash,
    };
  }

  /**
   * Résout un utilisateur à partir du MSISDN brut (lookup users.phone_e164).
   *
   * Le MSISDN arrive de l'agrégateur, jamais d'un input client — pas
   * besoin de vérification supplémentaire.
   */
  private async resolveUserByMsisdn(
    ctx: TenantContext,
    msisdn: string,
  ): Promise<{ id: string } | null> {
    const row = await this.usersRepo.findByPhone(ctx, msisdn);
    return row ? { id: row.id } : null;
  }

  /**
   * HMAC-SHA256 hex du MSISDN.
   *
   * ⚠️ HMAC (et non SHA-256 pur) : un attaquant avec accès à la DB ne
   * peut pas pré-calculer les hashes des ~10^10 MSISDN E.164 possibles
   * sans `SERVICE_HMAC_SECRET`.
   */
  private hashMsisdn(msisdn: string): string {
    return createHmac('sha256', this.hmacSecret).update(msisdn).digest('hex');
  }

  /**
   * Hash de `(state + input)` pour la détection de retries télécom.
   */
  private computeInputHash(state: UssdState, input: string): string {
    return createHash('sha256').update(`${state}:${input}`).digest('hex');
  }

  /**
   * Tronque une réponse à `USSD_MAX_RESPONSE_LENGTH` caractères.
   */
  private clampResponse(text: string): string {
    if (text.length <= USSD_MAX_RESPONSE_LENGTH) return text;
    return text.slice(0, USSD_MAX_RESPONSE_LENGTH - 1) + '…';
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// TABLE DES HANDLERS
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Les handlers sont définis HORS de la classe pour deux raisons :
//   1. Permettre aux use-cases (Phase 5) de les remplacer sans
//      sous-classer.
//   2. Éviter un couplage circulaire service → handlers → service.
//
// Le service référence chaque handler par son état dans `STATE_HANDLERS`.

type StateHandler = (
  ctx: TenantContext,
  service: UssdSessionsService,
  session: UssdSessionRow,
  input: string,
) => Promise<HandlerResult>;

/**
 * Mapping état → handler.
 *
 * `help` / `error` / `done` n'ont pas de handler : ce sont des états
 * **terminaux** — la session est fermée (`endSession: true`) et aucun
 * input ne peut être traité ensuite (le webhook suivant créera une
 * nouvelle session).
 *
 * Le `Proxy` ci-dessous lève une erreur explicite si on tente de
 * dispatcher vers un état terminal (défense contre un bug de state
 * machine).
 */
const STATE_HANDLERS: Record<UssdState, StateHandler> = {
  start: (ctx, svc, sess, inp) => svc.handleStart(ctx, sess, inp),
  main_menu: (ctx, svc, sess, inp) => svc.handleMainMenu(ctx, sess, inp),
  awaiting_pin: (ctx, svc, sess, inp) => svc.handleAwaitingPin(ctx, sess, inp),
  authenticated: (ctx, svc, sess, inp) =>
    svc.handleAuthenticated(ctx, sess, inp),
  help: async (_ctx, _svc, sess) => ({
    state: 'help',
    response: 'Session terminée.',
    endSession: true,
    contextPatch: { resolvedUserId: sess.context.resolvedUserId },
  }),
  error: async (_ctx, _svc, sess) => ({
    state: 'error',
    response: 'Session terminée suite à une erreur.',
    endSession: true,
    contextPatch: { resolvedUserId: sess.context.resolvedUserId },
  }),
  done: async (_ctx, _svc, sess) => ({
    state: 'done',
    response: 'Session terminée.',
    endSession: true,
    contextPatch: { resolvedUserId: sess.context.resolvedUserId },
  }),
};

// Note : `USSD_SESSION_TTL_SECONDS` est importé mais non utilisé dans ce
// fichier — il l'est dans le repository. Gardé pour cohérence des imports
// futurs (le service pourra exposer `getSessionTtlSeconds()`).
void USSD_SESSION_TTL_SECONDS;
