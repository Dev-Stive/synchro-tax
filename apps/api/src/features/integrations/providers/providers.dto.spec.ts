/**
 * Tests de validation runtime du contrat fournisseur.
 *
 * Les cas couvrent les défauts de création, les contraintes héritées du
 * schéma PostgreSQL, les propriétés nullable du patch et les paramètres de
 * recherche/pagination exposés par le contrôleur.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CreateProviderRequest,
  CreateProviderSchema,
  ListProvidersQueryDto,
  ListProvidersResponseDto,
  ListProvidersQuerySchema,
  ProviderResponse,
  UpdateProviderRequest,
  UpdateProviderSchema,
} from './providers.dto';

/** Valid minimal provider payload used as a baseline for focused variations. */
const createPayload = {
  code: 'tax_portal_cm',
  name: 'Tax Portal',
  kind: 'tax_administration',
  evidenceNote: 'API availability is not known.',
  verifiedOn: '2026-01-15',
};

describe('provider DTO schemas', () => {
  /** Prevents Swagger schemas from losing property descriptions or concrete types. */
  it('documents every request and response property in OpenAPI', () => {
    const models = [
      CreateProviderRequest,
      UpdateProviderRequest,
      ListProvidersQueryDto,
      ProviderResponse,
      ListProvidersResponseDto,
    ];

    for (const model of models) {
      const propertyKeys =
        (Reflect.getMetadata(
          'swagger/apiModelPropertiesArray',
          model.prototype,
        ) as string[] | undefined) ?? [];

      expect(propertyKeys.length, model.name).toBeGreaterThan(0);

      for (const propertyKey of propertyKeys) {
        const propertyName = propertyKey.slice(1);
        const metadata = Reflect.getMetadata(
          'swagger/apiModelProperties',
          model.prototype,
          propertyName,
        ) as { description?: string; type?: unknown } | undefined;

        expect(
          metadata?.description,
          `${model.name}.${propertyName}`,
        ).toBeTruthy();
        expect(metadata?.type, `${model.name}.${propertyName}`).toBeDefined();
      }
    }
  });

  /** Applies DB-aligned defaults for optional catalogue fields. */
  it('accepts a provider with unknown API availability and applies defaults', () => {
    const parsed = CreateProviderSchema.parse(createPayload);

    expect(parsed.countryCodes).toEqual([]);
    expect(parsed.apiAvailability).toBe('unknown');
    expect(parsed.evidenceUrls).toEqual([]);
    expect(parsed.isPublic).toBe(false);
    expect(parsed.isFeatured).toBe(false);
    expect(parsed.sortOrder).toBe(0);
    expect(parsed.docsUrl).toBeUndefined();
    expect(parsed.description).toBeUndefined();
  });

  /** Rejects evidence-free claims that a provider API is known. */
  it('requires evidence URLs for known API availability', () => {
    const result = CreateProviderSchema.safeParse({
      ...createPayload,
      apiAvailability: 'public_documented',
    });

    expect(result.success).toBe(false);
  });

  /** Accepts a supported status only when its proof URLs are supplied. */
  it('accepts known API availability with HTTPS evidence', () => {
    expect(
      CreateProviderSchema.safeParse({
        ...createPayload,
        apiAvailability: 'public_documented',
        evidenceUrls: ['https://example.test/docs'],
      }).success,
    ).toBe(true);
  });

  /** Validates the database's stable provider-code and HTTPS URL constraints. */
  it('rejects invalid codes and non-HTTPS URLs', () => {
    expect(
      CreateProviderSchema.safeParse({
        ...createPayload,
        code: 'Invalid-Code',
      }).success,
    ).toBe(false);
    expect(
      CreateProviderSchema.safeParse({
        ...createPayload,
        docsUrl: 'http://example.test/docs',
      }).success,
    ).toBe(false);
    expect(
      CreateProviderSchema.safeParse({
        ...createPayload,
        docsUrl: 'https://user:password@example.test/docs',
      }).success,
    ).toBe(false);
  });

  /** Prevents malformed country lists, empty patches, and protected writes. */
  it('validates unique country codes and rejects empty or unknown patches', () => {
    expect(UpdateProviderSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateProviderSchema.safeParse({ id: 'provider-id', name: 'Updated' })
        .success,
    ).toBe(false);
    expect(
      UpdateProviderSchema.safeParse({
        countryCodes: ['CM', 'CM'],
      }).success,
    ).toBe(false);
    expect(
      UpdateProviderSchema.safeParse({
        countryCodes: ['cm'],
      }).success,
    ).toBe(false);
  });

  /** Allows clients to clear optional metadata without confusing null and omission. */
  it('preserves explicit nulls for nullable provider fields in a patch', () => {
    expect(
      UpdateProviderSchema.parse({
        docsUrl: null,
        portalUrl: null,
        shortSummary: null,
        description: null,
        logoUrl: null,
        coverUrl: null,
        contactEmail: null,
        contactUrl: null,
      }),
    ).toEqual({
      docsUrl: null,
      portalUrl: null,
      shortSummary: null,
      description: null,
      logoUrl: null,
      coverUrl: null,
      contactEmail: null,
      contactUrl: null,
    });
  });

  /** Enforces pagination bounds and rejects unknown list filters. */
  it('validates provider list query limits and filters', () => {
    expect(ListProvidersQuerySchema.parse({ limit: '25' }).limit).toBe(25);
    expect(ListProvidersQuerySchema.safeParse({ limit: '201' }).success).toBe(
      false,
    );
    expect(
      ListProvidersQuerySchema.safeParse({
        cursor: 'x'.repeat(2_001),
      }).success,
    ).toBe(false);
    expect(
      ListProvidersQuerySchema.safeParse({ unsupported: 'value' }).success,
    ).toBe(false);
  });
});
