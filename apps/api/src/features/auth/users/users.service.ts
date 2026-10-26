/**
 * Rôle : Règles métier de `users` : validation des transitions de statut,
 * contrôles d'unicité (email/phone), anonymisation RGPD, mapping
 * `UserRow` → `UserResponse` (retrait de `password_hash`).
 *
 * Ne fait aucun SQL — toutes les requêtes passent par
 * `UsersRepository`. L'audit des mutations est produit par
 * `AuditInterceptor` côté HTTP (pas ici).
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/users/users.repository.ts`
 *   - `apps/api/src/features/auth/users/users.dto.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `users` (délégué au repository).
 *
 * À implémenter :
 *   - `findById(ctx, id)` → `UserResponse` (404 si absent)
 *   - `list(ctx, query)` → `{ items, nextCursor }`
 *   - `update(ctx, id, dto)` → `UserResponse`
 *   - `changeStatus(ctx, id, dto)` → `UserResponse`
 *   - `anonymize(ctx, id, dto)` → `UserResponse`
 *
 * À respecter :
 *   - **Ne jamais retourner `UserRow` au controller** — toujours mapper
 *     via `toResponse()` (retire `passwordHash`, `failedLoginCount`,
 *     `lockedUntil`, `identityProvider`, `identitySubject`).
 *   - Les transitions de statut sont validées manuellement (pas de
 *     trigger `enforce_state_transition` sur `users` dans le schéma).
 *   - Les erreurs métier sont des `HttpException` Nest avec un
 *     `ProblemDetail` (RFC 9457) + `code` stable (voir `ProblemDetailsFilter`
 *     pour la traduction via `I18nService`).
 *   - Les emails/téléphones déjà utilisés par un AUTRE utilisateur
 *     actif → `409 ConflictException` (`code='auth.email_taken'` /
 *     `'auth.phone_taken'`).
 *
 * Migrations d'origine : 0002_identity
 */

import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import type {
  AnonymizeUserDto,
  ChangeUserStatusDto,
  ListUsersQuery,
  UpdateUserDto,
  UserStatus,
} from './users.dto';
import { UsersRepository, type UserRow } from './users.repository';

/**
 * Réponse API d'un utilisateur — **sans champ sensible**.
 */
export interface UserResponse {
  id: string;
  fullName: string;
  email: string | null;
  emailVerifiedAt: string | null;
  phoneE164: string | null;
  phoneVerifiedAt: string | null;
  status: UserStatus;
  locale: string;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  anonymizedAt: string | null;
}

/**
 * Transitions de statut autorisées.
 *
 * Source unique de vérité côté service (pas de trigger DB sur `users`).
 * Format : `from → Set<to>`. Une cible absente = transition refusée.
 */
const STATUS_TRANSITIONS: Record<UserStatus, ReadonlySet<AdminStatusTarget>> = {
  pending_verification: new Set(['active', 'locked', 'disabled']),
  active: new Set(['locked', 'disabled']),
  locked: new Set(['active', 'disabled']),
  disabled: new Set(['active']),
  // Un compte anonymisé est terminal — aucune transition possible.
  anonymized: new Set(),
};

/** Import du type depuis dto.ts pour éviter la duplication. */
type AdminStatusTarget = ChangeUserStatusDto['status'];

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly repo: UsersRepository) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne un utilisateur par ID, ou lance `NotFoundException` (404).
   *
   * Le message est volontairement générique : ne pas révéler si
   * l'utilisateur existe dans une autre organisation (ce n'est pas
   * applicable à `users` qui est plateforme, mais le pattern reste
   * uniforme).
   *
   * @param ctx Contexte tenant
   * @param id  UUID de l'utilisateur
   * @returns La réponse API sans champ sensible
   * @throws NotFoundException (404) si l'utilisateur n'existe pas
   */
  async findById(ctx: TenantContext, id: string): Promise<UserResponse> {
    const row = await this.repo.findById(ctx, id);
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Utilisateur introuvable',
        status: 404,
        detail: 'Aucun utilisateur ne correspond à cet identifiant.',
        code: 'users.not_found',
      });
    }
    return this.toResponse(row);
  }

  /**
   * Liste paginée d'utilisateurs (admin).
   *
   * @param ctx   Contexte tenant
   * @param query Filtres + pagination validés par Zod
   * @returns `{ items, nextCursor }`
   */
  async list(
    ctx: TenantContext,
    query: ListUsersQuery,
  ): Promise<{ items: UserResponse[]; nextCursor: string | null }> {
    const { rows, nextCursor } = await this.repo.list(ctx, query);
    return {
      items: rows.map((r) => this.toResponse(r)),
      nextCursor,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Met à jour partiellement un utilisateur.
   *
   * Vérifie au préalable :
   *   - l'utilisateur existe (404 sinon)
   *   - l'email (si fourni) n'est pas déjà pris (409 `auth.email_taken`)
   *   - le téléphone (si fourni) n'est pas déjà pris (409 `auth.phone_taken`)
   *
   * @param ctx Contexte tenant
   * @param id  UUID de l'utilisateur
   * @param dto Champs à modifier
   * @returns L'utilisateur mis à jour
   * @throws NotFoundException, ConflictException
   */
  async update(
    ctx: TenantContext,
    id: string,
    dto: UpdateUserDto,
  ): Promise<UserResponse> {
    // 1. Existence
    const current = await this.repo.findById(ctx, id);
    if (!current) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Utilisateur introuvable',
        status: 404,
        code: 'users.not_found',
      });
    }

    // 2. Unicité email (si changement)
    if (dto.email !== undefined && dto.email !== current.email) {
      const other = await this.repo.findByEmail(ctx, dto.email);
      if (other && other.id !== id) {
        throw new ConflictException({
          type: 'https://guc.cm/errors/auth-email-taken',
          title: 'Email déjà utilisé',
          status: 409,
          detail: 'Un autre compte utilise déjà cet email.',
          code: 'auth.email_taken',
        });
      }
    }

    // 3. Unicité téléphone (si changement)
    if (dto.phoneE164 !== undefined && dto.phoneE164 !== current.phoneE164) {
      const other = await this.repo.findByPhone(ctx, dto.phoneE164);
      if (other && other.id !== id) {
        throw new ConflictException({
          type: 'https://guc.cm/errors/auth-phone-taken',
          title: 'Téléphone déjà utilisé',
          status: 409,
          detail: 'Un autre compte utilise déjà ce numéro.',
          code: 'auth.phone_taken',
        });
      }
    }

    // 4. Update
    const updated = await this.repo.update(ctx, id, dto);
    if (!updated) {
      // Course : l'utilisateur a été supprimé entre la lecture et l'update.
      throw new NotFoundException();
    }
    return this.toResponse(updated);
  }

  /**
   * Change le statut d'un utilisateur.
   *
   * Valide la transition (`STATUS_TRANSITIONS`), refuse toute cible
   * invalide (400 `auth.invalid_status_transition`).
   *
   * @param ctx Contexte tenant
   * @param id  UUID
   * @param dto Statut cible + motif
   * @returns L'utilisateur mis à jour
   * @throws NotFoundException, BadRequestException
   */
  async changeStatus(
    ctx: TenantContext,
    id: string,
    dto: ChangeUserStatusDto,
  ): Promise<UserResponse> {
    const current = await this.repo.findById(ctx, id);
    if (!current) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Utilisateur introuvable',
        status: 404,
        code: 'users.not_found',
      });
    }

    const allowed = STATUS_TRANSITIONS[current.status];
    if (!allowed.has(dto.status)) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-invalid-status-transition',
        title: 'Transition de statut invalide',
        status: 400,
        detail: `Impossible de passer de « ${current.status} » à « ${dto.status} ».`,
        code: 'auth.invalid_status_transition',
      });
    }

    const updated = await this.repo.changeStatus(ctx, id, dto.status);
    if (!updated) throw new NotFoundException();
    return this.toResponse(updated);
  }

  /**
   * Anonymise définitivement un utilisateur (RGPD).
   *
   * Idempotent : si déjà anonymisé, retourne l'état courant (200).
   * Sinon, efface toutes les PII et passe le statut à `anonymized`.
   *
   * @param ctx Contexte tenant
   * @param id  UUID
   * @param dto Motif (journalisé par `AuditInterceptor`)
   * @returns L'utilisateur anonymisé
   * @throws NotFoundException
   */
  async anonymize(
    ctx: TenantContext,
    id: string,
    dto: AnonymizeUserDto,
  ): Promise<UserResponse> {
    const current = await this.repo.findById(ctx, id);
    if (!current) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Utilisateur introuvable',
        status: 404,
        code: 'users.not_found',
      });
    }

    if (current.status === 'anonymized') {
      return this.toResponse(current);
    }

    this.logger.warn(`Anonymisation users.id=${id} — motif : ${dto.reason}`);

    const updated = await this.repo.anonymize(ctx, id);
    if (!updated) throw new NotFoundException();
    return this.toResponse(updated);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MAPPING
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Mappe `UserRow` → `UserResponse` en retirant tous les champs
   * sensibles ou internes.
   *
   * Champs **retirés** : `passwordHash`, `failedLoginCount`,
   * `lockedUntil`, `passwordChangedAt`, `identityProvider`,
   * `identitySubject`.
   */
  private toResponse(row: UserRow): UserResponse {
    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      emailVerifiedAt: row.emailVerifiedAt?.toISOString() ?? null,
      phoneE164: row.phoneE164,
      phoneVerifiedAt: row.phoneVerifiedAt?.toISOString() ?? null,
      status: row.status,
      locale: row.locale,
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      anonymizedAt: row.anonymizedAt?.toISOString() ?? null,
    };
  }
}
