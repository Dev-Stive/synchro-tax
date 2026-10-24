/**
 * Rôle : Règles d'application de `ussd_sessions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de auth/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/ussd-sessions/ussd-sessions.repository.ts
 *   - apps/api/src/features/auth/ussd-sessions/ussd-sessions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : ussd_sessions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<UssdSessionsRow | null>
 *   - list(ctx: TenantContext, query: ListUssdSessionsQuery): Promise<UssdSessionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateUssdSessionsDto): Promise<UssdSessionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateUssdSessionsDto): Promise<UssdSessionsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0019_channels_security
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  UssdSessionsRepository,
  UssdSessionsRow,
} from './ussd-sessions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `ussd_sessions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class UssdSessionsService {
  constructor(private readonly repo: UssdSessionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<UssdSessionsRow> {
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
