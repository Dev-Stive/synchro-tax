/**
 * Rôle : Règles d'application de `verification_challenges` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de auth/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/verification-challenges/verification-challenges.repository.ts
 *   - apps/api/src/features/auth/verification-challenges/verification-challenges.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : verification_challenges
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<VerificationChallengesRow | null>
 *   - list(ctx: TenantContext, query: ListVerificationChallengesQuery): Promise<VerificationChallengesRow[]>
 *   - create(ctx: TenantContext, dto: CreateVerificationChallengesDto): Promise<VerificationChallengesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateVerificationChallengesDto): Promise<VerificationChallengesRow>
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
  VerificationChallengesRepository,
  VerificationChallengesRow,
} from './verification-challenges.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `verification_challenges`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class VerificationChallengesService {
  constructor(private readonly repo: VerificationChallengesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<VerificationChallengesRow> {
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
