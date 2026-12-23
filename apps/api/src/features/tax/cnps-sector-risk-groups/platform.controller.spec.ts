import { describe, expect, it, vi } from 'vitest';
import { PATH_METADATA } from '@nestjs/common/constants';

import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { PlatformCnpsSectorRiskGroupsController } from './platform.controller';

describe('PlatformCnpsSectorRiskGroupsController', () => {
  const service = {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const context = {
    userId: 'platform-user-id',
    taxCountryCode: 'CM',
  } as never;

  it('is mounted under the platform tax route and requires a platform role', () => {
    expect(
      Reflect.getMetadata(
        PATH_METADATA,
        PlatformCnpsSectorRiskGroupsController,
      ),
    ).toBe('platform/tax/cnps-sector-risk-groups');
    expect(
      Reflect.getMetadata('guards', PlatformCnpsSectorRiskGroupsController),
    ).toContain(PlatformRoleGuard);
  });

  it('requires platform.validate_rules for all CRUD operations', () => {
    const prototype = PlatformCnpsSectorRiskGroupsController.prototype;

    for (const method of ['list', 'create', 'update', 'delete'] as const) {
      expect(
        Reflect.getMetadata(PERMISSION_METADATA_KEY, prototype[method]),
      ).toEqual(['platform.validate_rules']);
    }
  });

  it('delegates each operation with the authenticated context', async () => {
    const controller = new PlatformCnpsSectorRiskGroupsController(
      service as never,
    );
    const createBody = {
      sectorCode: 'commerce',
      sectorLabel: 'Commerce',
      riskGroup: 'A',
      atRate: '0.0175',
    } as never;
    const updateBody = { sectorLabel: 'Commerce de détail' } as never;
    const record = { id: 'sector-id' };

    service.list.mockResolvedValue({ items: [record] });
    service.create.mockResolvedValue(record);
    service.update.mockResolvedValue(record);
    service.delete.mockResolvedValue(undefined);

    await expect(controller.list(context)).resolves.toEqual({
      items: [record],
    });
    await expect(controller.create(context, createBody)).resolves.toBe(record);
    await expect(
      controller.update(context, 'sector-id', updateBody),
    ).resolves.toBe(record);
    await expect(
      controller.delete(context, 'sector-id'),
    ).resolves.toBeUndefined();

    expect(service.list).toHaveBeenCalledWith(context);
    expect(service.create).toHaveBeenCalledWith(context, createBody);
    expect(service.update).toHaveBeenCalledWith(
      context,
      'sector-id',
      updateBody,
    );
    expect(service.delete).toHaveBeenCalledWith(context, 'sector-id');
  });
});
