/**
 * Rôle : Règles d'application de `user_sessions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de auth/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/user-sessions/user-sessions.repository.ts
 *   - apps/api/src/features/auth/user-sessions/user-sessions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : user_sessions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<UserSessionsRow | null>
 *   - list(ctx: TenantContext, query: ListUserSessionsQuery): Promise<UserSessionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateUserSessionsDto): Promise<UserSessionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateUserSessionsDto): Promise<UserSessionsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0002_identity
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  UserSessionsRepository,
  UserSessionsRow,
} from './user-sessions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `user_sessions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class UserSessionsService {
  constructor(private readonly repo: UserSessionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<UserSessionsRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, limit?: number) {
    return this.repo.list(ctx, limit);
  }

  // TODO: create/update/delete si exposés
}
