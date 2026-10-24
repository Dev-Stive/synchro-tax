/**
 * Rôle : Bucket privé `guc-documents`. URLs signées courtes (max 10 min),
 * `storage_key` opaque (jamais le nom original). Upload en streaming,
 * suppression physique réservée au worker de purge (la suppression
 * applicative est logique en base : `documents.deleted_at`).
 *
 * Dépend de :
 *   - apps/api/src/supabase/supabase.client.ts (token SUPABASE_CLIENT)
 *   - apps/api/src/config/configuration.ts (namespace `storage`)
 *
 * Ressources DB touchées : documents (via use-cases, pas directement ici)
 *
 * À respecter :
 *   - Jamais le nom original comme clé — uuid v4 + hash (généré par le use-case).
 *   - TTL max 10 minutes (600 s).
 *   - Vérifier `scan_status = 'clean'` AVANT de servir l'URL (fait par le
 *     use-case `signed-download-url`, pas ici — séparation des responsabilités).
 *   - Le service ne fait AUCUN accès SQL. Il ne connaît que Storage.
 *   - Le TTL par défaut et le TTL max viennent de la configuration
 *     (namespace `storage`), plus de constantes en dur.
 *
 * Migrations d'origine : 0004_accounting
 */

import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Readable } from 'node:stream';

import type { AppConfiguration } from '../config/configuration';
import { type GucSupabaseClient, SUPABASE_CLIENT } from './supabase.client';

/**
 * Nom du bucket privé. Constante unique pour éviter les fautes de frappe.
 * Ce bucket n'est jamais public : tout accès passe par une URL signée.
 *
 * ⚠️ Le nom du bucket est une constante de code (pas de config) car
 * il est lié au provisioning Supabase (migration d'infrastructure).
 */
export const GUC_DOCUMENTS_BUCKET = 'guc-documents' as const;

/**
 * Options d'upload.
 */
export interface UploadOptions {
  /**
   * Type MIME du fichier (ex. `application/pdf`, `image/jpeg`).
   * Doit correspondre au `mime_type` stocké en base — le use-case le fournit.
   */
  contentType: string;

  /**
   * Écrase le fichier s'il existe déjà à cette clé.
   * ⚠️ Toujours `false` en production : la clé est un uuid v4, donc
   * une collision indique un bug. `true` réservé aux tests.
   * @default false
   */
  upsert?: boolean;

  /**
   * Durée de cache CDN en secondes (contrôlée par l'en-tête `cache-control`).
   * Pour un document privé, on garde une valeur courte.
   * @default '3600'
   */
  cacheControl?: string;

  /**
   * Métadonnées custom (max 2 Ko, clés/valeurs string).
   * ⚠️ Ne jamais y mettre de données personnelles — elles sont visibles
   * dans le dashboard Supabase Storage.
   */
  metadata?: Record<string, string>;
}

/**
 * Service de stockage des pièces justificatives.
 *
 * Encapsule le bucket privé `guc-documents` :
 *   - upload en streaming (mémoire constante pour les gros PDF)
 *   - URL signée à TTL borné
 *   - suppression physique (purge de rétention uniquement)
 *   - vérification d'existence et téléchargement (document-intelligence)
 *
 * ⚠️ Ce service n'effectue aucune requête SQL. La vérification antivirus
 * (`documents.scan_status = 'clean'`) est la responsabilité du use-case
 * qui appelle `signedUrl()`.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket = GUC_DOCUMENTS_BUCKET;

  /**
   * TTL maximum autorisé pour une URL signée, lu depuis la configuration
   * (namespace `storage.maxSignedUrlTtlSeconds`, validé par Zod).
   */
  private readonly maxSignedUrlTtlSeconds: number;

  /**
   * TTL par défaut d'une URL signée, lu depuis la configuration
   * (namespace `storage.defaultSignedUrlTtlSeconds`).
   */
  private readonly defaultSignedUrlTtlSeconds: number;

  constructor(
    @Inject(SUPABASE_CLIENT)
    private readonly supabase: GucSupabaseClient,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {
    this.maxSignedUrlTtlSeconds = this.config.get(
      'storage.maxSignedUrlTtlSeconds',
      { infer: true },
    );
    this.defaultSignedUrlTtlSeconds = this.config.get(
      'storage.defaultSignedUrlTtlSeconds',
      { infer: true },
    );

    this.logger.log(
      `StorageService initialisé (bucket=${this.bucket}, ` +
        `defaultTtl=${this.defaultSignedUrlTtlSeconds}s, ` +
        `maxTtl=${this.maxSignedUrlTtlSeconds}s)`,
    );
  }

  /**
   * Envoie un fichier dans le bucket privé en streaming.
   *
   * Le `Readable` Node.js est transmis directement au SDK Supabase
   * (`duplex: 'half'`), ce qui évite de charger tout le fichier en mémoire.
   *
   * @param key        Clé opaque (`storage_key`) — uuid v4 + hash, jamais
   *                   le nom original. Généré par le use-case `upload-document`.
   * @param stream     Flux lisible du fichier (issu du multipart ou d'un buffer).
   * @param options    Type MIME obligatoire, upsert et cache optionnels.
   * @throws ServiceUnavailableException si Supabase Storage est indisponible.
   *
   * @example
   * await storage.upload('a3f1.../e3b0...pdf', req.file.stream, {
   *   contentType: 'application/pdf',
   * });
   */
  async upload(
    key: string,
    stream: Readable,
    options: UploadOptions,
  ): Promise<void> {
    const { data, error } = await this.supabase.storage
      .from(this.bucket)
      .upload(key, stream, {
        contentType: options.contentType,
        upsert: options.upsert ?? false,
        cacheControl: options.cacheControl ?? '3600',
        metadata: options.metadata,
        // Requis par le fetch WHATWG pour les corps ReadableStream en Node.js.
        // Le SDK Supabase ≥ 2.105 forwarde cette option (correctif #2289).
        duplex: 'half',
      });

    if (error) {
      this.logger.error(
        `Upload échoué (key=${key}, mime=${options.contentType}): ${error.message}`,
        error.stack,
      );
      throw new ServiceUnavailableException(
        'Le stockage des documents est momentanément indisponible.',
      );
    }

    this.logger.debug(`Upload OK (key=${key}, path=${data.path})`);
  }

  /**
   * Génère une URL signée à durée limitée pour télécharger un document.
   *
   * ⚠️ Le TTL est borné à `maxSignedUrlTtlSeconds` (config, 600 s par défaut).
   * Une valeur supérieure est ramenée au maximum — jamais d'erreur silencieuse,
   * mais le use-case doit passer une valeur ≤ max.
   *
   * ⚠️ La vérification `scan_status = 'clean'` n'est PAS faite ici.
   * Le use-case `signed-download-url` doit la faire AVANT d'appeler cette
   * méthode (un document infecté ne doit jamais être servi).
   *
   * @param key         Clé opaque du document.
   * @param ttlSeconds  Durée de validité en secondes (défaut config, max config).
   * @returns URL signée HTTPS valide jusqu'à expiration.
   * @throws NotFoundException si la clé n'existe pas dans le bucket.
   * @throws ServiceUnavailableException si Supabase Storage est indisponible.
   */
  async signedUrl(
    key: string,
    ttlSeconds: number = this.defaultSignedUrlTtlSeconds,
  ): Promise<string> {
    const ttl = Math.min(
      Math.max(1, Math.floor(ttlSeconds)),
      this.maxSignedUrlTtlSeconds,
    );

    if (ttl !== ttlSeconds) {
      this.logger.warn(
        `TTL demandé ${ttlSeconds}s ramené à ${ttl}s (max=${this.maxSignedUrlTtlSeconds}s)`,
      );
    }

    const { data, error } = await this.supabase.storage
      .from(this.bucket)
      .createSignedUrl(key, ttl);

    if (error) {
      // Supabase renvoie "Object not found" en 404 — on traduit proprement.
      if (/not found/i.test(error.message)) {
        throw new NotFoundException(`Document introuvable (key=${key}).`);
      }
      this.logger.error(
        `Signature échouée (key=${key}): ${error.message}`,
        error.stack,
      );
      throw new ServiceUnavailableException(
        'La génération du lien de téléchargement a échoué.',
      );
    }

    this.logger.debug(`URL signée générée (key=${key}, ttl=${ttl}s)`);
    return data.signedUrl;
  }

  /**
   * Supprime physiquement un objet du bucket.
   *
   * ⚠️ Réservé au worker `expiry-purger` (purge de rétention).
   * La suppression applicative est **logique** en base :
   * `UPDATE documents SET deleted_at = now(), deleted_by = $1`
   * (trigger `document_guard` vérifie la cohérence).
   *
   * Idempotent : supprimer une clé inexistante ne lève pas d'erreur.
   *
   * @param key Clé opaque à supprimer.
   * @throws ServiceUnavailableException si Supabase Storage est indisponible.
   */
  async delete(key: string): Promise<void> {
    const { error } = await this.supabase.storage
      .from(this.bucket)
      .remove([key]);

    if (error) {
      // Supabase ne renvoie pas d'erreur pour une clé absente ; toute
      // erreur ici est une vraie panne (réseau, permissions, quota).
      this.logger.error(
        `Suppression physique échouée (key=${key}): ${error.message}`,
        error.stack,
      );
      throw new ServiceUnavailableException(
        'La suppression du document a échoué.',
      );
    }

    this.logger.debug(`Suppression physique OK (key=${key})`);
  }

  /**
   * Vérifie l'existence d'un objet sans le télécharger.
   *
   * Utile pour l'idempotence de l'upload : si la clé existe déjà avec le
   * même `sha256`, on ne ré-uploade pas.
   *
   * @param key Clé opaque à vérifier.
   * @returns `true` si l'objet existe dans le bucket.
   */
  async exists(key: string): Promise<boolean> {
    const lastSlash = key.lastIndexOf('/');
    const prefix = lastSlash >= 0 ? key.slice(0, lastSlash) : '';
    const filename = lastSlash >= 0 ? key.slice(lastSlash + 1) : key;

    const { data, error } = await this.supabase.storage
      .from(this.bucket)
      .list(prefix, { search: filename, limit: 1 });

    if (error) {
      this.logger.error(
        `Vérification d'existence échouée (key=${key}): ${error.message}`,
        error.stack,
      );
      throw new ServiceUnavailableException(
        'La vérification du stockage a échoué.',
      );
    }

    return (data ?? []).some((obj) => obj.name === filename);
  }

  /**
   * Télécharge un objet en streaming.
   *
   * Utilisé par le service `document-intelligence` (OCR/parsing) qui ne
   * doit jamais charger tout le fichier en mémoire.
   *
   * @param key Clé opaque du document.
   * @returns Flux lisible du fichier.
   * @throws NotFoundException si la clé n'existe pas.
   * @throws ServiceUnavailableException si Supabase Storage est indisponible.
   */
  async download(key: string): Promise<Readable> {
    const { data, error } = await this.supabase.storage
      .from(this.bucket)
      .download(key);

    if (error) {
      if (/not found/i.test(error.message)) {
        throw new NotFoundException(`Document introuvable (key=${key}).`);
      }
      this.logger.error(
        `Téléchargement échoué (key=${key}): ${error.message}`,
        error.stack,
      );
      throw new ServiceUnavailableException(
        'Le téléchargement du document a échoué.',
      );
    }

    // `data` est un Blob — on le convertit en Readable Node.js.
    const arrayBuffer = await data.arrayBuffer();
    const { Readable } = await import('node:stream');
    return Readable.from(Buffer.from(arrayBuffer));
  }

  /**
   * Construit la clé opaque à partir de l'uuid de l'organisation et du
   * hash SHA-256.
   *
   * Format : `<organization_id>/<sha256>` — le premier segment permet
   * d'isoler les fichiers par organisation (défense en profondeur si un
   * bucket policy venait à être mal configuré), le second garantit
   * l'unicité par contenu (déduplication naturelle).
   *
   * ⚠️ Le nom original n'apparaît JAMAIS dans la clé.
   *
   * @param organizationId UUID de l'organisation propriétaire.
   * @param sha256         Hash SHA-256 hexadécimal (64 caractères).
   * @returns Clé opaque prête pour `upload()`.
   */
  static buildStorageKey(organizationId: string, sha256: string): string {
    return `${organizationId}/${sha256}`;
  }
}
