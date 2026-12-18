/**
 * Règles d'application de l'administration plateforme des connexions.
 *
 * Le service vérifie les relations et les invariants de production, orchestre
 * le cycle de vie Vault et convertit les enregistrements internes en réponses
 * publiques sans référence de secret. Le dépôt demeure l'unique propriétaire
 * du SQL.
 */
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  SECRET_RESOLVER,
  SecretResolutionError,
  type SecretResolver,
} from '../../../common/secrets/secret-resolver';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ConnectionResponse,
  CreateConnectionDto,
  ListConnectionsQuery,
  ListConnectionsResponse,
  UpdateConnectionDto,
} from './connections.dto';
import {
  ConnectionsRepository,
  type ConnectionCreateFields,
  type ConnectionRecord,
  type ConnectionSecretUpdate,
  type ConnectionUpdateFields,
} from './connections.repository';

/**
 * Service d'application des connexions de portée plateforme.
 *
 * Il ne contient pas de logique SQL ni de routage HTTP. Les effets Vault
 * interviennent seulement lors de la création, rotation ou révocation d'un
 * secret; les valeurs en clair ne sont ni journalisées ni retournées.
 */
@Injectable()
export class ConnectionsService {
  private readonly logger = new Logger(ConnectionsService.name);

  /**
   * Connecte le dépôt SQL au gestionnaire partagé de secrets.
   *
   * @param repo Dépôt SQL des connexions d'intégration.
   * @param secrets Service commun de stockage et révocation Vault.
   */
  constructor(
    private readonly repo: ConnectionsRepository,
    @Inject(SECRET_RESOLVER) private readonly secrets: SecretResolver,
  ) {}

  /**
   * Lit une connexion par UUID et retourne uniquement sa projection publique.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param id UUID de la connexion.
   * @param providerId UUID parent facultatif pour une route imbriquée.
   * @returns Détail public sans secret ni référence Vault.
   * @throws NotFoundException si la connexion ne correspond pas au parent.
   */
  async findById(
    ctx: RequestContext,
    id: string,
    providerId?: string,
  ): Promise<ConnectionResponse> {
    const record = await this.repo.findById(ctx, id, providerId);
    if (!record) throw new NotFoundException('Connexion introuvable.');
    return toConnectionResponse(record);
  }

  /**
   * Retourne une page transverse de connexions.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param query Filtres de liste validés par Zod.
   * @returns Page publique avec curseur keyset.
   */
  async list(
    ctx: RequestContext,
    query: ListConnectionsQuery,
  ): Promise<ListConnectionsResponse> {
    const page = await this.repo.list(ctx, query);
    return {
      items: page.rows.map(toConnectionResponse),
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Retourne les connexions d'un fournisseur vérifié.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param query Filtres et curseur de la page.
   * @returns Page limitée au fournisseur du chemin.
   * @throws NotFoundException si le fournisseur n'existe pas.
   */
  async listForProvider(
    ctx: RequestContext,
    providerId: string,
    query: ListConnectionsQuery,
  ): Promise<ListConnectionsResponse> {
    await this.assertProviderExists(ctx, providerId);
    const page = await this.repo.list(ctx, { ...query, providerId });
    return {
      items: page.rows.map(toConnectionResponse),
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Crée une connexion rattachée au fournisseur du chemin.
   *
   * Un credential est d'abord stocké dans Vault; seule sa référence opaque
   * est passée au dépôt. Si l'insertion échoue, le nouveau secret est
   * compensatoirement supprimé et toute défaillance de nettoyage est remontée.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param dto Données de création validées par le schéma Zod.
   * @returns Connexion créée sans secret ni référence Vault.
   * @throws NotFoundException si le fournisseur parent n'existe pas.
   * @throws BadRequestException si les preuves de production sont insuffisantes.
   */
  async create(
    ctx: RequestContext,
    providerId: string,
    dto: CreateConnectionDto,
  ): Promise<ConnectionResponse> {
    await this.assertProviderExists(ctx, providerId);
    assertProductionProof(dto);

    const secretReference =
      dto.secret === undefined
        ? null
        : await this.storeSecret(
            dto.secret,
            dto.code,
            providerId,
            dto.environment,
          );
    const secret: ConnectionSecretUpdate = {
      reference: secretReference,
      rotatedAt: secretReference === null ? null : new Date().toISOString(),
    };
    const { secret: _plaintext, ...fields } = dto;

    try {
      const record = await this.repo.create(
        ctx,
        providerId,
        fields satisfies ConnectionCreateFields,
        secret,
      );
      return toConnectionResponse(record);
    } catch (error) {
      if (secretReference !== null) {
        await this.deleteOrphanedSecret(secretReference);
      }
      throw error;
    }
  }

  /**
   * Met à jour une connexion existante sans accepter de secret vide.
   *
   * Le schéma runtime garantit un patch non vide. Les invariants de production
   * sont vérifiés sur l'état fusionné; une rotation Vault précède la mise à
   * jour SQL et l'ancien secret n'est supprimé qu'après le succès de celle-ci.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID parent attendu.
   * @param id UUID de la connexion à modifier.
   * @param dto Patch partiel validé.
   * @returns Projection publique mise à jour.
   * @throws NotFoundException si l'identifiant ne correspond pas au parent.
   * @throws BadRequestException si l'état final de production manque de preuve.
   */
  async update(
    ctx: RequestContext,
    providerId: string,
    id: string,
    dto: UpdateConnectionDto,
  ): Promise<ConnectionResponse> {
    const current = await this.findRecord(ctx, providerId, id);
    assertProductionProof({
      environment: dto.environment ?? current.environment,
      isEnabled: dto.isEnabled ?? current.isEnabled,
      accessConfirmed: dto.accessConfirmed ?? current.accessConfirmed,
      evidenceReference:
        dto.evidenceReference === undefined
          ? current.evidenceReference
          : dto.evidenceReference,
    });

    const { secret: plaintext, ...fields } = dto;
    let secretUpdate: ConnectionSecretUpdate | undefined;
    let newSecretReference: string | null = null;
    if (plaintext !== undefined) {
      newSecretReference = await this.storeSecret(
        plaintext,
        dto.code ?? current.code,
        providerId,
        dto.environment ?? current.environment,
      );
      secretUpdate = {
        reference: newSecretReference,
        rotatedAt: new Date().toISOString(),
      };
    }

    let updated: ConnectionRecord | null;
    try {
      updated = await this.repo.update(
        ctx,
        providerId,
        id,
        fields satisfies ConnectionUpdateFields,
        secretUpdate,
      );
    } catch (error) {
      if (newSecretReference !== null) {
        await this.deleteOrphanedSecret(newSecretReference);
      }
      throw error;
    }

    if (!updated) {
      if (newSecretReference !== null) {
        await this.deleteOrphanedSecret(newSecretReference);
      }
      throw new NotFoundException('Connexion introuvable.');
    }

    if (
      newSecretReference !== null &&
      current.secretReference !== null &&
      current.secretReference !== newSecretReference
    ) {
      await this.deleteReplacedSecret(current.secretReference);
    }
    return toConnectionResponse(updated);
  }

  /**
   * Révoque le secret d'une connexion désactivée sans toucher à sa configuration.
   *
   * Le service conserve temporairement le secret en mémoire pour pouvoir
   * restaurer une référence Vault si l'écriture SQL échoue après suppression.
   * La valeur n'est jamais journalisée ni transmise au dépôt.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID parent attendu.
   * @param id UUID de la connexion.
   * @returns Promesse résolue une fois la révocation confirmée.
   * @throws ConflictException si la connexion est activée ou change durant l'opération.
   * @throws ServiceUnavailableException si Vault ou la compensation échoue.
   */
  async removeSecret(
    ctx: RequestContext,
    providerId: string,
    id: string,
  ): Promise<void> {
    const current = await this.findRecord(ctx, providerId, id);
    if (current.isEnabled) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-connection-must-be-disabled',
        title: 'Connexion activée',
        status: 409,
        detail: 'Désactivez la connexion avant de révoquer son credential.',
        code: 'integrations.connection_must_be_disabled',
      });
    }
    if (current.secretReference === null) return;

    const oldReference = current.secretReference;
    const plaintext = await this.resolveSecret(oldReference);
    await this.deleteVaultSecret(oldReference);

    let cleared: ConnectionRecord | null;
    try {
      cleared = await this.repo.clearSecret(ctx, providerId, id, oldReference);
    } catch (error) {
      await this.restoreSecretAfterDatabaseFailure(
        ctx,
        providerId,
        current,
        oldReference,
        plaintext,
      );
      throw error;
    }

    if (cleared) return;

    const latest = await this.repo.findById(ctx, id, providerId);
    if (latest?.secretReference === oldReference) {
      await this.restoreSecretAfterDatabaseFailure(
        ctx,
        providerId,
        current,
        oldReference,
        plaintext,
      );
    }
    throw new ConflictException({
      type: 'https://guc.cm/errors/integration-connection-secret-changed',
      title: 'Credential modifié simultanément',
      status: 409,
      detail:
        'La connexion a changé pendant la révocation; vérifiez son état et réessayez.',
      code: 'integrations.connection_secret_changed',
    });
  }

  /**
   * Supprime une connexion désactivée, sans secret ni ressource dépendante.
   *
   * Les clés étrangères constituent le dernier contrôle de dépendance; elles
   * sont traduites par le dépôt en conflit 409 sûr.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID parent attendu.
   * @param id UUID de la connexion à supprimer.
   * @returns Promesse résolue lorsque la ligne a été supprimée.
   * @throws ConflictException si la connexion est active ou possède un secret.
   * @throws NotFoundException si l'identifiant ne correspond pas au parent.
   */
  async delete(
    ctx: RequestContext,
    providerId: string,
    id: string,
  ): Promise<void> {
    const current = await this.findRecord(ctx, providerId, id);
    if (current.isEnabled) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-connection-must-be-disabled',
        title: 'Connexion activée',
        status: 409,
        detail: 'Désactivez la connexion avant de la supprimer.',
        code: 'integrations.connection_must_be_disabled',
      });
    }
    if (current.secretReference !== null) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-connection-secret-present',
        title: 'Credential encore configuré',
        status: 409,
        detail: 'Révoquez le credential Vault avant de supprimer la connexion.',
        code: 'integrations.connection_secret_present',
      });
    }

    const deleted = await this.repo.delete(ctx, providerId, id);
    if (deleted) return;

    const latest = await this.repo.findById(ctx, id, providerId);
    if (!latest) throw new NotFoundException('Connexion introuvable.');
    throw new ConflictException({
      type: 'https://guc.cm/errors/integration-connection-state-changed',
      title: 'Connexion modifiée simultanément',
      status: 409,
      detail:
        'La connexion ne satisfait plus les conditions de suppression; rechargez son état.',
      code: 'integrations.connection_state_changed',
    });
  }

  /**
   * Charge un enregistrement interne en vérifiant explicitement son fournisseur.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID parent attendu.
   * @param id UUID de la connexion.
   * @returns Enregistrement interne avec référence Vault privée.
   * @throws NotFoundException si la connexion n'appartient pas au parent.
   */
  private async findRecord(
    ctx: RequestContext,
    providerId: string,
    id: string,
  ): Promise<ConnectionRecord> {
    const record = await this.repo.findById(ctx, id, providerId);
    if (!record) throw new NotFoundException('Connexion introuvable.');
    return record;
  }

  /**
   * Refuse une relation fournisseur absente avant toute opération enfant.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @throws NotFoundException si le fournisseur n'existe pas.
   */
  private async assertProviderExists(
    ctx: RequestContext,
    providerId: string,
  ): Promise<void> {
    if (!(await this.repo.providerExists(ctx, providerId))) {
      throw new NotFoundException('Fournisseur introuvable.');
    }
  }

  /**
   * Enregistre un credential dans Vault avec des métadonnées non secrètes.
   *
   * @param plaintext Secret fourni dans la requête.
   * @param code Code opérationnel de la connexion.
   * @param providerId UUID du fournisseur parent.
   * @param environment Environnement ciblé.
   * @returns Référence opaque Vault à persister.
   * @throws ServiceUnavailableException si Vault ne peut pas stocker le secret.
   */
  private async storeSecret(
    plaintext: string,
    code: string,
    providerId: string,
    environment: string,
  ): Promise<string> {
    try {
      return await this.secrets.store(
        plaintext,
        `Integration connection ${code}`,
        `Credential for provider ${providerId} in ${environment}.`,
      );
    } catch (error) {
      if (error instanceof SecretResolutionError) {
        throw vaultUnavailableException();
      }
      throw error;
    }
  }

  /**
   * Résout un secret uniquement en mémoire pour la compensation de révocation.
   *
   * @param reference Référence Vault opaque observée dans la ligne.
   * @returns Secret déchiffré, jamais journalisé.
   * @throws ServiceUnavailableException si Vault ne peut pas le résoudre.
   */
  private async resolveSecret(reference: string): Promise<string> {
    try {
      return await this.secrets.resolve(reference);
    } catch (error) {
      if (error instanceof SecretResolutionError) {
        throw vaultUnavailableException();
      }
      throw error;
    }
  }

  /**
   * Supprime une valeur Vault après que sa référence n'est plus utilisée.
   *
   * @param reference Référence Vault opaque.
   * @throws ServiceUnavailableException si la suppression échoue.
   */
  private async deleteVaultSecret(reference: string): Promise<void> {
    try {
      await this.secrets.delete(reference);
    } catch (error) {
      if (error instanceof SecretResolutionError) {
        throw vaultUnavailableException();
      }
      throw error;
    }
  }

  /**
   * Supprime une référence Vault nouvellement créée après échec de sa persistance.
   *
   * Une défaillance de compensation n'est pas masquée : l'appelant reçoit une
   * erreur 503 explicite et un log générique sans secret ni référence.
   *
   * @param reference Référence Vault du secret qui n'a pas été attaché.
   * @throws ServiceUnavailableException si le nettoyage compensatoire échoue.
   */
  private async deleteOrphanedSecret(reference: string): Promise<void> {
    try {
      await this.secrets.delete(reference);
    } catch {
      this.logger.error(
        'Unable to remove an unreferenced integration credential from Vault',
      );
      throw vaultUnavailableException();
    }
  }

  /**
   * Supprime l'ancien credential après qu'une rotation a été persistée.
   *
   * @param reference Ancienne référence Vault qui n'est plus utilisée.
   * @throws ServiceUnavailableException si Vault ne confirme pas le nettoyage.
   */
  private async deleteReplacedSecret(reference: string): Promise<void> {
    try {
      await this.secrets.delete(reference);
    } catch {
      this.logger.error(
        'Unable to remove a replaced integration credential from Vault',
      );
      throw vaultUnavailableException();
    }
  }

  /**
   * Réécrit dans Vault un secret supprimé avant l'échec de sa révocation SQL.
   *
   * La restauration remplace la référence uniquement si la ligne conserve
   * l'ancienne valeur; une référence concurrente n'est jamais écrasée.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param current Enregistrement initial utilisé pour nommer le secret.
   * @param oldReference Référence supprimée du coffre.
   * @param plaintext Secret temporairement conservé en mémoire.
   * @throws ServiceUnavailableException si le secret ou sa référence ne peut
   *         pas être restauré de manière cohérente.
   */
  private async restoreSecretAfterDatabaseFailure(
    ctx: RequestContext,
    providerId: string,
    current: ConnectionRecord,
    oldReference: string,
    plaintext: string,
  ): Promise<void> {
    const latest = await this.repo.findById(ctx, current.id, providerId);
    if (!latest || latest.secretReference !== oldReference) return;

    const replacement = await this.storeSecret(
      plaintext,
      current.code,
      providerId,
      current.environment,
    );
    let restored: boolean;
    try {
      restored = await this.repo.restoreSecret(
        ctx,
        providerId,
        current.id,
        oldReference,
        replacement,
        new Date().toISOString(),
      );
    } catch {
      this.logger.error(
        'Unable to confirm restoration of an integration credential reference',
      );
      throw vaultUnavailableException();
    }
    if (restored) return;

    await this.deleteOrphanedSecret(replacement);
    throw vaultUnavailableException();
  }
}

/**
 * Vérifie les preuves exigées par la contrainte SQL de production.
 *
 * @param connection État complet ou partiel de la connexion à valider.
 * @throws BadRequestException lorsque l'état final active une production
 *         sans confirmation d'accès et référence de preuve.
 */
function assertProductionProof(connection: {
  environment: string;
  isEnabled: boolean;
  accessConfirmed: boolean;
  evidenceReference?: string | null;
}): void {
  if (connection.environment !== 'production' || !connection.isEnabled) return;
  if (connection.accessConfirmed && connection.evidenceReference?.trim()) {
    return;
  }
  throw new BadRequestException({
    type: 'https://guc.cm/errors/integration-connection-proof-required',
    title: 'Preuve de connexion requise',
    status: 400,
    detail:
      'Une connexion de production activée exige un accès confirmé et une référence de preuve.',
    code: 'integrations.connection_proof_required',
  });
}

/**
 * Projette l'enregistrement privé vers la forme publique documentée.
 *
 * L'absence de `secretReference` dans l'objet retourné est intentionnelle :
 * seul `hasSecret` indique si une valeur est configurée.
 *
 * @param record Ligne interne du dépôt.
 * @returns Réponse sérialisable sans valeur ni référence Vault.
 */
function toConnectionResponse(record: ConnectionRecord): ConnectionResponse {
  return {
    id: record.id,
    providerId: record.providerId,
    code: record.code,
    kind: record.kind,
    environment: record.environment,
    label: record.label,
    isEnabled: record.isEnabled,
    isPrimary: record.isPrimary,
    baseUrl: record.baseUrl,
    hasSecret: record.secretReference !== null,
    accessConfirmed: record.accessConfirmed,
    evidenceReference: record.evidenceReference,
    countryCode: record.countryCode,
    secretRotatedAt: record.secretRotatedAt,
    secretExpiresAt: record.secretExpiresAt,
    sortOrder: record.sortOrder,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/**
 * Construit l'erreur publique sûre utilisée pour les indisponibilités Vault.
 *
 * @returns Erreur HTTP 503 sans référence, nom SQL ou valeur secrète.
 */
function vaultUnavailableException(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    type: 'https://guc.cm/errors/integration-secret-vault-unavailable',
    title: 'Coffre de secrets indisponible',
    status: 503,
    detail:
      'Le coffre de secrets ne peut pas terminer cette opération. Réessayez ou contactez un administrateur.',
    code: 'integrations.secret_vault_unavailable',
  });
}
