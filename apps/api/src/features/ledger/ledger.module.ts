/**
 * Rôle : Module NestJS de la feature ledger. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/ledger.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - @Module({...}) export class LedgerModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';
import { AccountPlansController } from './account-plans/account-plans.controller';
import { AccountPlansRepository } from './account-plans/account-plans.repository';
import { AccountPlansService } from './account-plans/account-plans.service';
import { PublishAccountPlanUseCase } from './use-cases/publish-account-plan.use-case';

@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [
    AccountPlansRepository,
    AccountPlansService,
    PublishAccountPlanUseCase,
  ],
  controllers: [AccountPlansController],
  exports: [],
})
export class LedgerModule {}
