import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CONNECTION_CODE_PATTERN,
  ConnectionResponse,
  CreateConnectionRequest,
  CreateConnectionSchema,
  ListConnectionsQueryDto,
  ListConnectionsQuerySchema,
  ListConnectionsResponse,
  UpdateConnectionRequest,
  UpdateConnectionSchema,
} from './connections.dto';

describe('connection contracts', () => {
  it('documents all OpenAPI properties with explicit types and descriptions', () => {
    for (const model of [
      CreateConnectionRequest,
      UpdateConnectionRequest,
      ConnectionResponse,
      ListConnectionsResponse,
      ListConnectionsQueryDto,
    ]) {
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
        ) as
          | {
              description?: string;
              type?: unknown;
              writeOnly?: boolean;
            }
          | undefined;

        expect(
          metadata?.description,
          `${model.name}.${propertyName}`,
        ).toBeTruthy();
        expect(metadata?.type, `${model.name}.${propertyName}`).toBeDefined();
      }
    }

    const secretMetadata = Reflect.getMetadata(
      'swagger/apiModelProperties',
      CreateConnectionRequest.prototype,
      'secret',
    ) as { writeOnly?: boolean } | undefined;
    expect(secretMetadata?.writeOnly).toBe(true);

    for (const propertyName of ['secret', 'secretReference']) {
      expect(
        Reflect.getMetadata(
          'swagger/apiModelProperties',
          ConnectionResponse.prototype,
          propertyName,
        ),
      ).toBeUndefined();
    }
  });

  it('defaults creation flags and validates production proof requirements', () => {
    expect(
      CreateConnectionSchema.parse({
        code: 'dgi-cm-production',
        kind: 'tax_administration',
        environment: 'sandbox',
        label: 'DGI sandbox',
      }),
    ).toMatchObject({
      isEnabled: false,
      isPrimary: false,
      accessConfirmed: false,
      sortOrder: 0,
    });

    expect(
      CreateConnectionSchema.safeParse({
        code: 'dgi-cm-production',
        kind: 'tax_administration',
        environment: 'production',
        label: 'DGI production',
        isEnabled: true,
      }).success,
    ).toBe(false);
  });

  it('rejects invalid URLs, blank credentials, empty patches, and unknown fields', () => {
    expect(
      CreateConnectionSchema.safeParse({
        code: 'dgi-cm-production',
        kind: 'tax_administration',
        environment: 'sandbox',
        label: 'DGI sandbox',
        baseUrl: 'http://example.test',
      }).success,
    ).toBe(false);
    expect(
      CreateConnectionSchema.safeParse({
        code: 'dgi-cm-production',
        kind: 'tax_administration',
        environment: 'sandbox',
        label: 'DGI sandbox',
        secret: '',
      }).success,
    ).toBe(false);
    expect(UpdateConnectionSchema.safeParse({}).success).toBe(false);
    expect(UpdateConnectionSchema.safeParse({ secret: null }).success).toBe(
      false,
    );
    expect(
      ListConnectionsQuerySchema.safeParse({ unknown: 'field' }).success,
    ).toBe(false);
    expect(CONNECTION_CODE_PATTERN.test('DGI CM')).toBe(false);
  });

  it('parses query-string limits and boolean filters into safe values', () => {
    expect(
      ListConnectionsQuerySchema.parse({
        limit: '25',
        isEnabled: 'false',
        countryCode: 'CM',
      }),
    ).toEqual({
      limit: 25,
      isEnabled: 'false',
      countryCode: 'CM',
    });
  });
});
