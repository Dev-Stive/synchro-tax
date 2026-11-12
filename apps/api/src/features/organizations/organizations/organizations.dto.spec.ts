import { describe, expect, it } from 'vitest';

import {
  CreateOrganizationSchema,
  MAX_ORGANIZATION_SECTOR_LENGTH,
  UpdateOrganizationBrandingSchema,
  UpdateOrganizationSchema,
} from './organizations.dto';

describe('organization image URL validation', () => {
  it('accepts HTTPS image URLs and the local public Supabase Storage URL', () => {
    expect(
      UpdateOrganizationBrandingSchema.safeParse({
        logoUrl:
          'https://project.supabase.co/storage/v1/object/public/guc-organization-assets/logo.png',
      }).success,
    ).toBe(true);

    expect(
      UpdateOrganizationBrandingSchema.safeParse({
        logoUrl:
          'http://127.0.0.1:54321/storage/v1/object/public/guc-organization-assets/logo.png',
      }).success,
    ).toBe(true);
  });

  describe('organization sector length validation', () => {
    it('accepts sector text up to the API storage limit', () => {
      const sector = 'x'.repeat(MAX_ORGANIZATION_SECTOR_LENGTH);

      expect(
        CreateOrganizationSchema.safeParse({
          kind: 'legal_entity',
          legalName: 'Organisation test',
          countryCode: 'CM',
          baseCurrency: 'XAF',
          sector,
        }).success,
      ).toBe(true);
      expect(UpdateOrganizationSchema.safeParse({ sector }).success).toBe(true);
    });

    it('rejects sector text beyond the API storage limit', () => {
      const sector = 'x'.repeat(MAX_ORGANIZATION_SECTOR_LENGTH + 1);

      expect(
        CreateOrganizationSchema.safeParse({
          kind: 'legal_entity',
          legalName: 'Organisation test',
          countryCode: 'CM',
          baseCurrency: 'XAF',
          sector,
        }).success,
      ).toBe(false);
      expect(UpdateOrganizationSchema.safeParse({ sector }).success).toBe(
        false,
      );
    });
  });

  it('rejects loopback URLs outside the public Supabase Storage bucket', () => {
    expect(
      UpdateOrganizationBrandingSchema.safeParse({
        logoUrl: 'http://localhost:3001/v1/organizations/assets/logo.png',
      }).success,
    ).toBe(false);
  });

  it('rejects HTTPS URLs that are not public Supabase Storage image URLs', () => {
    expect(
      UpdateOrganizationBrandingSchema.safeParse({
        logoUrl: 'https://cdn.example.com/organizations/logo.png',
      }).success,
    ).toBe(false);
  });
});
