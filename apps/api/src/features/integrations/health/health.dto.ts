/**
 * Contrats Zod et OpenAPI de consultation de la santé des intégrations.
 *
 * L’état du disjoncteur est géré par le flux d’exécution des intégrations et
 * la fonction SQL dédiée. L’administration peut le consulter et le filtrer,
 * mais ne peut pas créer ni modifier directement les enregistrements.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

import {
  CAPABILITY_MODES,
  type CapabilityMode,
} from '../capabilities/capabilities.dto';
import { CapabilityCodeSchema } from '../capability-types/capability-types.dto';

/** Valeurs de l’énumération PostgreSQL `circuit_state`. */
export const CIRCUIT_STATES = ['closed', 'open', 'half_open'] as const;

/** État de disjoncteur persisté par le moteur de routage. */
export type CircuitState = (typeof CIRCUIT_STATES)[number];

/**
 * Valide les filtres de la liste de santé et sa pagination keyset.
 *
 * Le curseur contient un UUID opaque encodé en base64url. La pagination
 * utilise la clé stable `capability_id ASC`, et non un horodatage modifiable,
 * afin que les lignes ne changent pas de page pendant une transition d’état.
 */
export const ListIntegrationHealthQuerySchema = z
  .object({
    /** Taille maximale bornée pour maîtriser le coût de la lecture. */
    limit: z.coerce.number().int().min(1).max(200).default(50),
    /** Curseur de continuation opaque retourné par la page précédente. */
    cursor: z.string().min(1).max(256).optional(),
    /** État exact du disjoncteur recherché. */
    state: z.enum(CIRCUIT_STATES).optional(),
    /** Type exact de capacité issu du catalogue partagé. */
    capabilityCode: CapabilityCodeSchema.optional(),
    /** Filtre facultatif par UUID de connexion. */
    connectionId: z.uuid().optional(),
    /** Filtre facultatif par UUID de fournisseur. */
    providerId: z.uuid().optional(),
  })
  .strict();

/** Filtres et paramètres de pagination validés pour la liste de santé. */
export type ListIntegrationHealthQuery = z.infer<
  typeof ListIntegrationHealthQuerySchema
>;

/** Paramètres OpenAPI de l’index de santé en lecture seule. */
export class ListIntegrationHealthQueryDto {
  /** Nombre maximal d’enregistrements de santé retournés, entre 1 et 200. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Nombre maximal d’états de santé à retourner.',
    example: 50,
  })
  limit?: number;

  /** Curseur opaque reçu dans la réponse précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 256,
    description: 'Curseur opaque de la page précédente.',
    example: 'eyJpZCI6IjQ2OWU1NTI3LTk5YjMtNGZlYS04OGEwLTM2OGE4M2QwMGQ4MCJ9',
  })
  cursor?: string;

  /** Limite les résultats à un état de disjoncteur. */
  @ApiPropertyOptional({
    type: String,
    enum: CIRCUIT_STATES,
    description: 'État du disjoncteur à rechercher.',
    example: 'open',
  })
  state?: CircuitState;

  /** Limite les résultats à un code de type de capacité. */
  @ApiPropertyOptional({
    type: String,
    description: 'Code exact du type de capacité.',
    example: 'payment.collect',
  })
  capabilityCode?: string;

  /** Limite les résultats à une connexion. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'UUID de la connexion à filtrer.',
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  connectionId?: string;

  /** Limite les résultats à un fournisseur. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'UUID du fournisseur à filtrer.',
    example: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  })
  providerId?: string;
}

/** Projection publique sans secret d’un état de disjoncteur persisté. */
export class IntegrationHealthResponse {
  /** UUID de capacité et clé primaire de l’état de santé. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'UUID de la capacité dont l’état du disjoncteur est exposé.',
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  capabilityId!: string;

  /** Code stable du type de capacité. */
  @ApiProperty({
    type: String,
    description: 'Code métier du type de capacité.',
    example: 'payment.collect',
  })
  capabilityCode!: string;

  /** État actuel du disjoncteur, déterminé par les résultats d’exécution. */
  @ApiProperty({
    type: String,
    enum: CIRCUIT_STATES,
    description: 'État courant du disjoncteur.',
    example: 'open',
  })
  state!: CircuitState;

  /** Nombre d’échecs consécutifs depuis le dernier succès. */
  @ApiProperty({
    type: Number,
    description: 'Nombre d’échecs consécutifs enregistrés.',
    example: 5,
  })
  consecutiveFailures!: number;

  /** Date de la dernière exécution réussie, le cas échéant. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date du dernier succès, ou null si aucun succès n’est connu.',
    example: '2026-10-12T10:15:00.000Z',
  })
  lastSuccessAt!: string | null;

  /** Date de la dernière exécution échouée, le cas échéant. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date du dernier échec, ou null si aucun échec n’est connu.',
    example: '2026-10-12T10:14:00.000Z',
  })
  lastFailureAt!: string | null;

  /** Code d’erreur stable; aucun contenu fournisseur ni trace d’appel. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Code d’erreur normalisé reçu lors du dernier échec; aucun détail brut n’est exposé.',
    example: 'provider_timeout',
  })
  lastErrorCode!: string | null;

  /** Date à laquelle le disjoncteur est passé à l’état ouvert. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date d’ouverture du disjoncteur, ou null.',
    example: '2026-10-12T10:14:00.000Z',
  })
  openedAt!: string | null;

  /** Date à partir de laquelle une nouvelle sonde peut être tentée. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Prochaine date de sonde autorisée, ou null.',
    example: '2026-10-12T10:15:00.000Z',
  })
  nextProbeAt!: string | null;

  /** Date de la dernière mise à jour de l’état de disjoncteur. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date de la dernière mise à jour de cet état.',
    example: '2026-10-12T10:14:00.000Z',
  })
  updatedAt!: string;

  /** UUID de la connexion parente. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'UUID de la connexion à laquelle appartient la capacité.',
    example: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  })
  connectionId!: string;

  /** Code stable de la connexion parente. */
  @ApiProperty({
    type: String,
    description: 'Code stable de la connexion.',
    example: 'notchpay-production',
  })
  connectionCode!: string;

  /** Environnement de la connexion parente. */
  @ApiProperty({
    type: String,
    enum: ['sandbox', 'production'],
    description: 'Environnement de la connexion.',
    example: 'production',
  })
  connectionEnvironment!: 'sandbox' | 'production';

  /** UUID du fournisseur, ou null pour une connexion système. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'UUID du fournisseur associé, ou null pour une connexion système.',
    example: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  })
  providerId!: string | null;

  /** Code fournisseur, ou null pour une connexion système. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Code du fournisseur associé, ou null pour une connexion système.',
    example: 'notchpay',
  })
  providerCode!: string | null;

  /** Mode d’exécution de la capacité. */
  @ApiProperty({
    type: String,
    enum: CAPABILITY_MODES,
    description: 'Mode d’exécution configuré pour la capacité.',
    example: 'live',
  })
  capabilityMode!: CapabilityMode;

  /** Indique si le routage peut sélectionner cette capacité. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si le routeur peut sélectionner cette capacité.',
    example: true,
  })
  capabilityEnabled!: boolean;
}

/** Résultat paginé d’une consultation de santé plateforme. */
export class ListIntegrationHealthResponse {
  /** État de santé des lignes de la page actuelle. */
  @ApiProperty({
    type: [IntegrationHealthResponse],
    description: 'États de santé de la page courante.',
  })
  items!: IntegrationHealthResponse[];

  /** Curseur opaque de continuation, ou null en fin de liste. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Curseur de continuation à transmettre, ou null en fin de liste.',
    example: null,
  })
  nextCursor!: string | null;
}
