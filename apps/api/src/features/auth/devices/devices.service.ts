/**
 * Rôle : Règles d'application de `devices` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de auth/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/devices/devices.repository.ts
 *   - apps/api/src/features/auth/devices/devices.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : devices
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DevicesRow | null>
 *   - list(ctx: TenantContext, query: ListDevicesQuery): Promise<DevicesRow[]>
 *   - create(ctx: TenantContext, dto: CreateDevicesDto): Promise<DevicesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDevicesDto): Promise<DevicesRow>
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

import { DevicesRepository, DevicesRow } from './devices.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `devices`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DevicesService {
  constructor(private readonly repo: DevicesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<DevicesRow> {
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
