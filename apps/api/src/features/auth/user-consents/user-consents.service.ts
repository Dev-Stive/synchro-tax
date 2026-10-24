/**
 * Rôle : Règles d'application de `user_consents` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de auth/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/user-consents/user-consents.repository.ts
 *   - apps/api/src/features/auth/user-consents/user-consents.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : user_consents
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<UserConsentsRow | null>
 *   - list(ctx: TenantContext, query: ListUserConsentsQuery): Promise<UserConsentsRow[]>
 *   - create(ctx: TenantContext, dto: CreateUserConsentsDto): Promise<UserConsentsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateUserConsentsDto): Promise<UserConsentsRow>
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
  UserConsentsRepository,
  UserConsentsRow,
} from './user-consents.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `user_consents`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class UserConsentsService {
  constructor(private readonly repo: UserConsentsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<UserConsentsRow> {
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
