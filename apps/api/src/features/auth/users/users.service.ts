/**
 * Rôle : Règles d'application de `users` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de auth/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/users/users.repository.ts
 *   - apps/api/src/features/auth/users/users.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : users
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<UsersRow | null>
 *   - list(ctx: TenantContext, query: ListUsersQuery): Promise<UsersRow[]>
 *   - create(ctx: TenantContext, dto: CreateUsersDto): Promise<UsersRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateUsersDto): Promise<UsersRow>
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

import { UsersRepository, UsersRow } from './users.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `users`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<UsersRow> {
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
