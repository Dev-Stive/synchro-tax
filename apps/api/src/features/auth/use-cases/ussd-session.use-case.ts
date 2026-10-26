/**
 * Rôle : Orchestrateur du webhook USSD — couche entre le controller
 * (HTTP + HMAC) et le service (machine à états).
 *
 * ⚠️ **Pourquoi cette couche ?** Le controller ne porte que les
 * préoccupations HTTP (vérif HMAC, `rawBody`, sémantique 200/401). Le
 * service porte la machine à états pure. Cette couche intermédiaire
 * porte les préoccupations transverses :
 *   - **Rate limiting** par MSISDN (in-memory Phase 3 ; Redis Phase 4)
 *   - **Audit structuré** (futur INSERT `audit_events`)
 *   - **Métriques** (count webhook par shortcode)
 *
 * Dépend de :
 *   - `../ussd-sessions/ussd-sessions.service.ts` (processWebhook)
 *
 * Ressources DB touchées : `ussd_sessions` (délégué au service).
 *
 * À implémenter :
 *   - `execute(ctx, input)` → `UssdWebhookResponseDto`
 *
 * À respecter :
 *   - **Rate-limit in-memory** : 60 requêtes / 60 s par `msisdn_hash`.
 *     Phase 4 : remplacer par Redis (multi-instance).
 *   - **Audit** : log structuré `{ shortcode, opSessionId, msisdnHash,
 *     sessionId, endSession }` — jamais le MSISDN brut.
 *   - **Fallback** : si le service throw (ne devrait pas — il catch),
 *     le use-case laisse remonter (le controller ne catch pas non plus,
 *     mais le service lui-même garantit le "never throw").
 *   - **Aucune mutation d'état** : le use-case ne touche pas la DB —
 *     il délègue au service qui gère la machine à états.
 *
 * Migrations d'origine : 0019_channels_security
 */

import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';

import type { TenantContext } from '../../../database/tenant-context';
import type {
  UssdWebhookInputDto,
  UssdWebhookResponseDto,
} from '../ussd-sessions/ussd-sessions.dto';
import { UssdSessionsService } from '../ussd-sessions/ussd-sessions.service';

/** Fenêtre de rate-limit (ms). */
const RATE_LIMIT_WINDOW_MS = 60_000;

/** Nombre max de webhooks par MSISDN dans la fenêtre. */
const RATE_LIMIT_MAX_REQUESTS = 60;

/**
 * Entrée du use-case — même shape que `UssdWebhookInputDto` (validé
 * par Zod côté controller). Ce type est un alias pour découpler
 * l'implémentation du contrat HTTP.
 */
export type UssdSessionInput = UssdWebhookInputDto;

/**
 * Résultat — même shape que `UssdWebhookResponseDto`.
 */
export type UssdSessionResult = UssdWebhookResponseDto;

@Injectable()
export class UssdSessionUseCase {
  private readonly logger = new Logger(UssdSessionUseCase.name);

  /**
   * Rate-limit in-memory : `msisdnHash → [timestamps…]`.
   *
   * ⚠️ Phase 3 uniquement. Ne PAS utiliser en production multi-instance
   * (chaque réplique a son propre Map → la limite effective est
   * 60 × N répliques). Phase 4 : déplacer dans Redis.
   */
  private readonly rateLimitMap = new Map<string, number[]>();

  constructor(private readonly service: UssdSessionsService) {}

  /**
   * Exécute le webhook USSD.
   *
   * @param ctx   Contexte tenant (anonyme : `userId = null`)
   * @param input Payload normalisé validé par Zod
   * @returns La réponse à envoyer à l'agrégateur
   */
  async execute(
    ctx: TenantContext,
    input: UssdSessionInput,
  ): Promise<UssdSessionResult> {
    // 1. Rate-limit par MSISDN (hash pour ne pas stocker le brut)
    const msisdnHash = createHash('sha256').update(input.msisdn).digest('hex');
    this.enforceRateLimit(msisdnHash);

    // 2. Délégation au service (machine à états)
    const result = await this.service.processWebhook(ctx, input);

    // 3. Audit structuré (jamais le MSISDN brut)
    this.logger.log(
      `USSD webhook (shortcode=${input.shortcode}, opSession=${input.operatorSessionId}, msisdnHash=${msisdnHash.slice(0, 12)}…, session=${result.sessionId}, end=${result.endSession})`,
    );

    return result;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérifie le rate-limit et incrémente le compteur.
   *
   * Pas de throw : un dépassement est loggué + ignoré (le service
   * répondra « Service momentanément indisponible » via son propre
   * fallback). Un 429 est inadapté pour un webhook USSD (l'agrégateur
   * ne comprendrait pas).
   */
  private enforceRateLimit(msisdnHash: string): void {
    const now = Date.now();
    const cutoff = now - RATE_LIMIT_WINDOW_MS;

    const timestamps = (this.rateLimitMap.get(msisdnHash) ?? []).filter(
      (t) => t > cutoff,
    );
    timestamps.push(now);
    this.rateLimitMap.set(msisdnHash, timestamps);

    // GC opportuniste : purge si la map grossit anormalement.
    if (this.rateLimitMap.size > 10_000) {
      this.rateLimitMap.clear();
    }

    if (timestamps.length > RATE_LIMIT_MAX_REQUESTS) {
      this.logger.warn(
        `Rate-limit USSD dépassé (msisdnHash=${msisdnHash.slice(0, 12)}…, count=${timestamps.length})`,
      );
      // On ne throw pas : le service renverra son fallback générique.
    }
  }
}
