/**
 * Rôle : Module NestJS de la marketplace. Enregistre le controller, le
 * service et le repository. Aucune dépendance circulaire — le module ne
 * touche à aucun autre feature.
 *
 * Dépend de : DatabaseModule (pour TenantContextRunner, déjà @Global)
 * Migration d'origine : 0024
 */

import { Module } from '@nestjs/common';
import { MarketplaceController } from './marketplace.controller';
import { MarketplaceRepository } from './marketplace.repository';
import { MarketplaceService } from './marketplace.service';

@Module({
  controllers: [MarketplaceController],
  providers: [MarketplaceService, MarketplaceRepository],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}
