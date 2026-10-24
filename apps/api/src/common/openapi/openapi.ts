/**
 * Rôle : Construit le document OpenAPI 3.1 à partir des décorateurs Nest
 * (`@ApiTags`, `@ApiOperation`, `@ApiResponse`, DTO Zod via `@nestjs/swagger`),
 * et expose deux helpers :
 *   - `buildOpenApiDocument(app)` : pour la doc live `/docs` en dev.
 *   - `writeOpenApiDocument(app, path)` : pour l'export statique vers
 *     `packages/contracts/openapi.json` (consommé par `openapi-typescript`).
 *
 * Dépend de :
 *   - @nestjs/swagger
 *   - apps/api/src/config/configuration.ts (`http.publicUrl`, `observability.nodeEnv`)
 *
 * À respecter :
 *   - Titre, version, description depuis `config` (pas de hardcode).
 *   - Schémas de sécurité déclarés : `sessionCookie` (httpOnly) et
 *     `bearerApp` (applications tierces).
 *   - Tags stables (utilisés par les clients générés). Un tag = une feature.
 *   - Servers : localhost en dev, `publicUrl` en prod.
 *   - Aucun appel DB, aucun effet de bord : purement transformatif.
 *   - L'export fichier est fait par `scripts/generate-openapi.sh` (hors
 *     du process Nest) → `writeOpenApiDocument` est exporté pour ce
 *     script, jamais appelé au runtime HTTP.
 */

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';

import type { AppConfiguration } from '../../config/configuration';

/**
 * Tags stables de l'OpenAPI — un par feature. L'ordre est l'ordre
 * d'affichage dans Swagger UI.
 *
 * ⚠️ Ne pas renommer : les clients générés s'en servent comme identifiants
 * de module.
 */
const TAGS: Array<{ name: string; description: string }> = [
  { name: 'auth', description: 'Authentification et comptes' },
  { name: 'organizations', description: 'Organisations et membres' },
  {
    name: 'reference',
    description: 'Référentiels (pays, devises, administrations)',
  },
  { name: 'access-control', description: 'Rôles et permissions' },
  { name: 'accounting', description: 'Comptabilité de trésorerie' },
  { name: 'documents', description: 'Pièces justificatives' },
  { name: 'invoicing', description: 'Facturation' },
  { name: 'tax', description: 'Référentiel fiscal et calculs' },
  { name: 'declarations', description: 'Dossiers de déclaration' },
  { name: 'payments', description: 'Paiements et reçus' },
  { name: 'ledger', description: 'Plan comptable et partie double' },
  { name: 'treasury', description: 'Trésorerie et imports' },
  { name: 'payroll', description: 'Personnel et paie' },
  { name: 'integrations', description: 'Intégrations sortantes' },
  { name: 'app-platform', description: "Plateforme d'applications" },
  { name: 'notifications', description: 'Notifications' },
  { name: 'support', description: 'Assistance' },
  { name: 'compliance', description: 'Audit et conformité' },
];

/**
 * Construit le document OpenAPI 3.1 depuis l'application Nest.
 *
 * @param app Application Nest initialisée (après `NestFactory.create`)
 * @returns Document OpenAPI prêt pour `SwaggerModule.setup` ou `writeFileSync`
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = app.get(ConfigService<AppConfiguration, true>);
  const publicUrl = config.get('http.publicUrl', { infer: true });
  const nodeEnv = config.get('observability.nodeEnv', { infer: true });

  const builder = new DocumentBuilder()
    .setTitle('GUC API')
    .setDescription(
      'API du Guichet Unique des Contribuables — gestion comptable, ' +
        'fiscale et documentaire pour les contribuables camerounais et CEMAC.',
    )
    .setVersion('0.1.0')
    .setContact('GUC', 'https://guc.cm', 'support@guc.cm')
    .setLicense('Propriétaire GUC', 'https://guc.cm/licence')
    // Serveurs : dev (localhost) + prod (publicUrl)
    .addServer('http://localhost:3001', 'Développement local')
    .addServer(publicUrl, nodeEnv === 'production' ? 'Production' : 'Staging')
    // Sécurité : cookie httpOnly (utilisateurs) + Bearer (applications)
    .addCookieAuth(
      'guc_session',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'guc_session',
        description:
          'Session utilisateur (httpOnly, Secure en prod, SameSite=Lax). ' +
          'Posé par POST /v1/auth/login. Rotation automatique toutes les 15 min.',
      },
      'sessionCookie',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT-like',
        description:
          'Jeton d’application (OAuth 2.0 avec PKCE S256). ' +
          'Émis par POST /v1/oauth/token. Portées limitées à `granted_scopes`.',
      },
      'bearerApp',
    )
    .addTag('system', 'Sondes et métadonnées');

  for (const tag of TAGS) {
    builder.addTag(tag.name, tag.description);
  }

  const documentConfig = builder.build();
  const document = SwaggerModule.createDocument(app, documentConfig);

  return document;
}

/**
 * Écrit le document OpenAPI sur disque (utilisé par
 * `scripts/generate-openapi.sh`).
 *
 * Crée les répertoires intermédiaires si nécessaire.
 *
 * @param app        Application Nest initialisée
 * @param outputPath Chemin absolu du fichier de sortie
 *                       (ex. `packages/contracts/openapi.json`)
 */
export function writeOpenApiDocument(
  app: INestApplication,
  outputPath: string,
): void {
  const logger = new Logger('OpenAPI');
  const document = buildOpenApiDocument(app);

  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, JSON.stringify(document, null, 2), 'utf-8');

  const pathCount = Object.keys(document.paths ?? {}).length;
  const schemaCount = Object.keys(document.components?.schemas ?? {}).length;
  logger.log(
    `OpenAPI écrit : ${outputPath} (${pathCount} routes, ${schemaCount} schémas)`,
  );
}
