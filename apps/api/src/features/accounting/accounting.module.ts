/**
 * Rôle : Module NestJS de la feature accounting. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - @Module({...}) export class AccountingModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';

/** Module Accounting — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [],
  controllers: [],
  exports: [],
})
export class AccountingModule {}
