import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { DocumentSequencesService } from './document-sequences.service';
import type { TenantContext } from '../../../database/tenant-context';

/** Contrôleur document_sequences — permissions vérifiées côté serveur. */
@Controller('v1/accounting/document-sequences')
@UseGuards(SessionGuard, PermissionsGuard)
export class DocumentSequencesController {
  constructor(private readonly service: DocumentSequencesService) {}
  @Get() list(@Query('limit') limit?: string) {
    return this.service.list(
      {} as unknown as TenantContext,
      Number(limit) || 50,
    );
  }
  @Get(':id') get(@Param('id') id: string) {
    return this.service.findById({} as unknown as TenantContext, id);
  }
}
