/**
 * Rôle : Module NestJS de la feature treasury. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/treasury.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - @Module({...}) export class TreasuryModule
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
import { FinancialAccountsController } from './financial-accounts/financial-accounts.controller';
import { FinancialAccountsRepository } from './financial-accounts/financial-accounts.repository';
import { FinancialAccountsService } from './financial-accounts/financial-accounts.service';
import { AccountTransactionsController } from './account-transactions/account-transactions.controller';
import { AccountTransactionsRepository } from './account-transactions/account-transactions.repository';
import { AccountTransactionsService } from './account-transactions/account-transactions.service';
import { ImportBatchesController } from './import-batches/import-batches.controller';
import { ImportBatchesRepository } from './import-batches/import-batches.repository';
import { ImportBatchesService } from './import-batches/import-batches.service';
import { ImportRowsController } from './import-rows/import-rows.controller';
import { ImportRowsRepository } from './import-rows/import-rows.repository';
import { ImportRowsService } from './import-rows/import-rows.service';

/** Module Treasury — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [
    FinancialAccountsRepository,
    FinancialAccountsService,
    AccountTransactionsRepository,
    AccountTransactionsService,
    ImportBatchesRepository,
    ImportBatchesService,
    ImportRowsRepository,
    ImportRowsService,
  ],
  controllers: [
    FinancialAccountsController,
    AccountTransactionsController,
    ImportBatchesController,
    ImportRowsController,
  ],
  exports: [],
})
export class TreasuryModule {}
