/**
 * Rôle : Module NestJS de la feature invoicing. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoicing.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : invoices, invoice_lines, invoice_payments, invoice_deliveries, customer_advances, advance_applications, credit_note_applications
 *
 * À implémenter :
 *   - @Module({...}) export class InvoicingModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0006_invoicing, 0008_payments_links, 0018_commerce_payroll, 0019_channels_security
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';

/** Module Invoicing — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [],
  controllers: [],
  exports: [],
})
export class InvoicingModule {}
