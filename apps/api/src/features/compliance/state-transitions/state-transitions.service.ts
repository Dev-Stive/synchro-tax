/**
 * Rôle : Règles d'application de `state_transitions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de compliance/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/state-transitions/state-transitions.repository.ts
 *   - apps/api/src/features/compliance/state-transitions/state-transitions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : state_transitions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<StateTransitionsRow | null>
 *   - list(ctx: TenantContext, query: ListStateTransitionsQuery): Promise<StateTransitionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateStateTransitionsDto): Promise<StateTransitionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateStateTransitionsDto): Promise<StateTransitionsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0001_foundation
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  StateTransitionsRepository,
  StateTransitionsRow,
} from './state-transitions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `state_transitions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class StateTransitionsService {
  constructor(private readonly repo: StateTransitionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<StateTransitionsRow> {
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
