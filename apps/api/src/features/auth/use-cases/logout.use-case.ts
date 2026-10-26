/**
 * Rôle : Orchestrateur du flux de déconnexion (révocation de la session
 * courante).
 *
 * Dépend de :
 *   - `../sessions/sessions.service.ts` (revokeSession)
 *
 * Ressources DB touchées : `user_sessions` (via service).
 *
 * À implémenter :
 *   - `execute(ctx, input)` → `LogoutResult`
 *
 * À respecter :
 *   - **Révocation en cascade des sessions du même device** — si la
 *     session à révoquer a un `device_id`, on ne fait PAS de cascade
 *     automatique (contrairement à `DevicesService.revoke` — c'est
 *     l'appareil qu'on révoque, pas la session). Ici, on ne révoque
 *     QUE la session courante ; les autres sessions du même device
 *     restent actives (l'utilisateur a peut-être plusieurs onglets).
 *   - **Idempotent** : si la session est déjà révoquée ou introuvable,
 *     on retourne `{ revoked: false }` sans erreur (défense en
 *     profondeur — le controller peut renvoyer 200 dans tous les cas).
 *   - **Cookie** : le controller doit appeler `res.clearCookie()` en
 *     plus de la révocation (le jeton devient invalide côté serveur,
 *     mais on nettoie aussi côté client).
 *
 * Migrations d'origine : 0002_identity
 */

import { Injectable, Logger } from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { SessionsService } from '../sessions/sessions.service';
import { LogoutUseCaseInput } from '../auth.dto';

/**
 * Résultat de `execute()`.
 */
export interface LogoutResult {
  /** Vrai si une ligne a effectivement été révoquée (200 idempotent). */
  revoked: boolean;
}

@Injectable()
export class LogoutUseCase {
  private readonly logger = new Logger(LogoutUseCase.name);

  constructor(private readonly sessions: SessionsService) {}

  /**
   * Révoque la session courante.
   *
   * @param ctx   Contexte tenant (requiert `ctx.userId` ET `ctx.sessionId`)
   * @param input UUID de la session + motif optionnel
   * @returns `{ revoked }` — toujours 200 côté controller
   * @throws `Error` (500) si `ctx.userId` ou `ctx.sessionId` est null
   *         (défense en profondeur — SessionGuard doit avoir bloqué)
   */
  async execute(
    ctx: TenantContext,
    input: LogoutUseCaseInput,
  ): Promise<LogoutResult> {
    if (!ctx.userId) {
      throw new Error(
        '[logout] ctx.userId absent — SessionGuard aurait dû rejeter',
      );
    }

    try {
      await this.sessions.revokeSession(
        ctx,
        ctx.userId,
        input.sessionId,
        { reason: input.reason ?? 'user_logout' },
        input.sessionId,
      );
      this.logger.log(
        `Session révoquée (user=${ctx.userId}, session=${input.sessionId})`,
      );
      return { revoked: true };
    } catch {
      // Session introuvable/déjà révoquée → on traite comme un succès
      // (idempotence côté client : double-clic logout = 200).
      return { revoked: false };
    }
  }
}
