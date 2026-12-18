/**
 * Adaptateur NotchPay pour les capacités de paiement.
 *
 * L’adaptateur utilise un seul appel de création sans retry automatique :
 * un timeout après acceptation distante ne doit pas créer un second débit.
 * La référence marchande est générée et dédupliquée par le serveur. Chaque
 * appel réel vérifie `accessConfirmed` et résout les clés uniquement depuis
 * Vault. Aucun secret ni corps de réponse fournisseur n’est journalisé.
 */
import { Inject, Injectable } from '@nestjs/common';
import {
  IntegrationAccessNotConfirmedError,
  IntegrationTimeoutError,
} from '../adapter.js';
import type {
  CollectInput,
  IntegrationAdapter,
  IntegrationContext,
  IntegrationResult,
  StatusInput,
} from '../adapter.js';
import {
  SECRET_RESOLVER,
  type SecretResolver,
} from '../../common/secrets/secret-resolver.js';
import { z } from 'zod';
import {
  mapNotchPayPayment,
  parseNotchPayCredentials,
  verifyNotchPaySignature,
} from './payment-gateway.mapper.js';

/** Délai maximal de chaque requête HTTP à NotchPay. */
const REQUEST_TIMEOUT_MS = 10_000;

/** Forme interne validée d’une demande de collecte. */
interface CollectPayload {
  amount: string;
  currency: string;
  reference: string;
  email: string;
  phone?: string;
  description: string;
  callbackUrl: string;
}

/** Adaptateur NotchPay pour `payment.collect` et `payment.status`. */
@Injectable()
export class NotchPayAdapter implements IntegrationAdapter {
  /** Code d’annuaire utilisé par les connexions et les charges. */
  readonly providerCode = 'notchpay';

  /**
   * @param secretResolver Résolveur partagé des secrets Vault.
   */
  constructor(
    @Inject(SECRET_RESOLVER)
    private readonly secretResolver: SecretResolver,
  ) {}

  /**
   * Initie une collecte hébergée NotchPay.
   *
   * Le résultat reste `pending`, même si l’API accepte la demande. Seul un
   * webhook à signature valide, confirmé par l’API de statut, peut activer
   * une souscription.
   *
   * @param input Montant, référence et coordonnées minimales du payeur.
   * @returns Résultat normalisé; l’URL hébergée est placée dans les métadonnées.
   * @throws IntegrationAccessNotConfirmedError si la connexion n’est pas autorisée.
   * @throws IntegrationTimeoutError si l’appel dépasse le délai borné.
   */
  async collect(input: CollectInput): Promise<IntegrationResult> {
    if (input.context.capability !== 'payment.collect') {
      return {
        status: 'rejected',
        error: {
          code: 'payment_operation_unimplemented',
          message: 'Cette opération de paiement n’est pas implémentée.',
        },
      };
    }
    const payload = validateCollectPayload(input.payload);
    const { apiKey } = await this.credentials(input.context);
    const baseUrl = getBaseUrl(input.context);
    const amount = toProviderAmount(payload.amount, payload.currency);
    const response = await this.request(`${baseUrl}/payments`, {
      method: 'POST',
      headers: this.headers(apiKey),
      body: JSON.stringify({
        amount,
        currency: payload.currency,
        reference: payload.reference,
        email: payload.email,
        ...(payload.phone ? { phone: payload.phone } : {}),
        description: payload.description,
        callback: payload.callbackUrl,
      }),
    });
    if (!response.ok) return mapHttpFailure(response.status);

    const body = await readJson(response);
    const payment = mapNotchPayPayment(findTransaction(body));
    if (!payment.authorizationUrl) {
      return {
        status: 'failed',
        error: {
          code: 'checkout_url_missing',
          message: 'Le prestataire n’a pas retourné une URL de paiement.',
          httpStatus: response.status,
        },
      };
    }
    return {
      status: 'pending',
      providerReference: payment.reference,
      metadata: { checkoutUrl: payment.authorizationUrl },
    };
  }

  /**
   * Interroge le statut distant d’une transaction existante.
   *
   * @param input Référence distante et connexion d’intégration.
   * @returns Statut et métadonnées minimales utiles à la réconciliation.
   * @throws IntegrationAccessNotConfirmedError si l’accès n’est pas autorisé.
   * @throws IntegrationTimeoutError si l’appel dépasse le délai borné.
   */
  async status(input: StatusInput): Promise<IntegrationResult> {
    if (input.context.capability !== 'payment.status') {
      return {
        status: 'rejected',
        error: {
          code: 'payment_operation_unimplemented',
          message: 'Cette opération de paiement n’est pas implémentée.',
        },
      };
    }
    if (!/^[A-Za-z0-9._:-]{1,255}$/.test(input.providerReference)) {
      return {
        status: 'rejected',
        error: {
          code: 'provider_reference_invalid',
          message: 'La référence de paiement n’est pas valide.',
        },
      };
    }
    const { apiKey } = await this.credentials(input.context);
    const baseUrl = getBaseUrl(input.context);
    const response = await this.request(
      `${baseUrl}/payments/${encodeURIComponent(input.providerReference)}`,
      { method: 'GET', headers: this.headers(apiKey) },
    );
    if (!response.ok) return mapHttpFailure(response.status);

    const body = await readJson(response);
    const payment = mapNotchPayPayment(findTransaction(body));
    return {
      status:
        payment.status === 'succeeded'
          ? 'confirmed'
          : payment.status === 'pending'
            ? 'pending'
            : 'failed',
      providerReference: payment.reference,
      metadata: {
        amount: payment.amount,
        currency: payment.currency,
        providerStatus: payment.status,
      },
    };
  }

  /**
   * Vérifie la signature webhook HMAC-SHA256 en temps constant.
   *
   * @param payload Corps brut exact du webhook.
   * @param headers En-têtes HTTP reçus.
   * @param secret Clé de webhook distincte de la clé API.
   * @returns Vrai seulement si la signature `X-Notch-Signature` correspond.
   */
  verifySignature(
    payload: string | Buffer,
    headers: Readonly<Record<string, string | string[] | undefined>>,
    secret: string,
  ): boolean {
    const raw = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
    const header = headers['x-notch-signature'];
    const signature = Array.isArray(header) ? header[0] : header;
    return verifyNotchPaySignature(raw, signature, secret);
  }

  /**
   * Vérifie un webhook avec la clé dédiée conservée dans Vault.
   *
   * @param payload Corps brut exact du webhook.
   * @param headers En-têtes HTTP reçus.
   * @param context Connexion résolue par le dépôt à partir de la charge.
   * @returns Vrai seulement si la signature HMAC est valide.
   */
  async verifyWebhook(
    payload: string | Buffer,
    headers: Readonly<Record<string, string | string[] | undefined>>,
    context: IntegrationContext,
  ): Promise<boolean> {
    const { webhookSecret } = await this.credentials(context);
    return this.verifySignature(payload, headers, webhookSecret);
  }

  /**
   * Résout le secret Vault après vérification de la permission de contact.
   *
   * @param context Contexte de la connexion sélectionnée côté serveur.
   * @returns Clés API et webhook déchiffrées en mémoire.
   * @throws IntegrationAccessNotConfirmedError si l’accès n’est pas confirmé.
   */
  async credentials(
    context: IntegrationContext,
  ): Promise<{ apiKey: string; webhookSecret: string }> {
    if (!context.connection.accessConfirmed) {
      throw new IntegrationAccessNotConfirmedError(
        this.providerCode,
        context.connection.code,
      );
    }
    if (!context.connection.secretReference) {
      throw new Error('notchpay_credentials_missing');
    }
    const raw = await this.secretResolver.resolve(
      context.connection.secretReference,
    );
    return parseNotchPayCredentials(raw);
  }

  /** En-têtes communs aux endpoints JSON NotchPay. */
  private headers(apiKey: string): HeadersInit {
    return {
      Authorization: apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
  }

  /**
   * Effectue une requête bornée, sans répétition automatique.
   *
   * @param url URL construite depuis la configuration HTTPS de la connexion.
   * @param init Requête HTTP sans secret journalisé.
   * @returns Réponse HTTP brute à normaliser par l’appelant.
   * @throws IntegrationTimeoutError en cas de timeout.
   * @throws Error pour une erreur réseau non liée au timeout.
   */
  private async request(url: string, init: RequestInit): Promise<Response> {
    const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new IntegrationTimeoutError(
          this.providerCode,
          REQUEST_TIMEOUT_MS,
        );
      }
      throw new Error('notchpay_network_error');
    }
  }
}

/**
 * Valide les paramètres serveur de la collecte avant toute résolution de secret.
 *
 * @param input Payload non fiable transmis par le workflow métier.
 * @returns Payload strictement typé.
 * @throws Error si une valeur est invalide.
 */
function validateCollectPayload(
  input: Readonly<Record<string, unknown>>,
): CollectPayload {
  const parsed = collectPayloadSchema.safeParse(input);
  if (!parsed.success) throw new Error('notchpay_collect_payload_invalid');
  return parsed.data;
}

/** Schéma runtime, strictement aligné sur le payload interne de checkout. */
const collectPayloadSchema = z
  .object({
    amount: z.string().regex(/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/),
    currency: z.string().regex(/^[A-Z]{3}$/),
    reference: z.string().regex(/^[A-Z0-9-]{8,40}$/),
    email: z.email(),
    phone: z.e164().optional(),
    description: z.string().min(1).max(255),
    callbackUrl: z.url().refine(isHttpsUrl),
  })
  .strict();

/**
 * Convertit un montant décimal en nombre JSON sans perte de précision.
 *
 * NotchPay ne reçoit pas de montant XAF fractionnaire; les autres devises
 * sont acceptées uniquement si leur valeur est sûre pour le type JSON number.
 *
 * @param amount Montant décimal stocké en base.
 * @param currency Devise ISO 4217.
 * @returns Nombre exact représentable par JavaScript.
 * @throws Error si le montant est fractionnaire en XAF ou dépasse la précision sûre.
 */
function toProviderAmount(amount: string, currency: string): number {
  if (currency === 'XAF' && !/^\d+(?:\.00)?$/.test(amount)) {
    throw new Error('notchpay_xaf_amount_must_be_integer');
  }
  const value = Number(amount);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error('notchpay_amount_not_supported');
  }
  return value;
}

/**
 * Construit l’origine HTTPS configurée et refuse tout endpoint non TLS.
 *
 * @param context Contexte de connexion établi côté serveur.
 * @returns URL de base sans slash final.
 * @throws Error si la base URL n’est pas HTTPS.
 */
function getBaseUrl(context: IntegrationContext): string {
  const value = context.connection.baseUrl ?? 'https://api.notchpay.co';
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error('notchpay_base_url_invalid');
  return url.toString().replace(/\/+$/, '');
}

/** Construit un résultat HTTP sûr, sans renvoyer le corps fournisseur. */
function mapHttpFailure(status: number): IntegrationResult {
  const rejected = status >= 400 && status < 500;
  return {
    status: rejected ? 'rejected' : 'failed',
    error: {
      code: rejected ? 'provider_rejected' : 'provider_unavailable',
      message: rejected
        ? 'Le prestataire a refusé la demande de paiement.'
        : 'Le prestataire de paiement est temporairement indisponible.',
      httpStatus: status,
    },
  };
}

/** Lit un JSON distant sans inclure le corps dans une erreur. */
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error('notchpay_response_invalid_json');
  }
}

/**
 * Récupère la transaction depuis les enveloppes JSON prises en charge.
 *
 * @param value Réponse distante non fiable.
 * @returns Objet transaction candidat validé ensuite par le mapper.
 */
function findTransaction(value: unknown): unknown {
  if (!isRecord(value)) return value;
  if (value.transaction !== undefined) return value.transaction;
  if (!isRecord(value.data)) return value.data ?? value;
  if (value.data.transaction !== undefined) return value.data.transaction;
  return value.data;
}

/** Garde de type utilisé pour dérouler des réponses JSON imbriquées. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Valide une URL de callback HTTPS sans credentials. */
function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' && url.username === '' && url.password === ''
    );
  } catch {
    return false;
  }
}

/**
 * Adaptateur volontairement inerte pour MTN MoMo Cameroon.
 *
 * Le contrat d’API, l’accès marchand et le schéma des secrets n’étant pas
 * vérifiés dans le dépôt, cet adaptateur ne réalise aucun appel réseau. La
 * connexion et les capacités correspondantes doivent rester désactivées en
 * base jusqu’à validation documentaire et contractuelle.
 */
@Injectable()
export class MtnMomoPaymentAdapter implements IntegrationAdapter {
  /** Code catalogue utilisé pour résoudre les routes MTN MoMo. */
  readonly providerCode = 'mtn_momo_cm';

  /**
   * Refuse l’encaissement jusqu’à validation de l’API officielle et de l’accès marchand.
   *
   * @param input Payload et contexte résolus par `RouteExecutor`.
   * @returns Rejet explicite sans requête réseau.
   */
  async collect(input: CollectInput): Promise<IntegrationResult> {
    return unverifiedProviderResult(this.providerCode, input.context);
  }

  /**
   * Refuse la consultation tant que le protocole de statut n’est pas confirmé.
   *
   * @param input Référence et contexte de la transaction.
   * @returns Rejet explicite sans requête réseau.
   */
  async status(input: StatusInput): Promise<IntegrationResult> {
    return unverifiedProviderResult(this.providerCode, input.context);
  }

  /**
   * Aucun webhook MTN n’est accepté avant validation de son protocole de signature.
   *
   * @returns Toujours `false` tant que la vérification n’est pas implémentée.
   */
  verifySignature(): boolean {
    return false;
  }
}

/**
 * Adaptateur volontairement inerte pour Orange Money Webpay Cameroun.
 *
 * Aucun endpoint, mécanisme d’authentification ou protocole de webhook n’est
 * supposé ici. Les appels échouent explicitement tant que ces éléments ne sont
 * pas vérifiés et que les capacités restent désactivées en base.
 */
@Injectable()
export class OrangeMoneyPaymentAdapter implements IntegrationAdapter {
  /** Code catalogue utilisé pour résoudre les routes Orange Money. */
  readonly providerCode = 'orange_money_cm';

  /**
   * Refuse l’encaissement jusqu’à validation de l’API officielle et de l’accès marchand.
   *
   * @param input Payload et contexte résolus par `RouteExecutor`.
   * @returns Rejet explicite sans requête réseau.
   */
  async collect(input: CollectInput): Promise<IntegrationResult> {
    return unverifiedProviderResult(this.providerCode, input.context);
  }

  /**
   * Refuse la consultation tant que le protocole de statut n’est pas confirmé.
   *
   * @param input Référence et contexte de la transaction.
   * @returns Rejet explicite sans requête réseau.
   */
  async status(input: StatusInput): Promise<IntegrationResult> {
    return unverifiedProviderResult(this.providerCode, input.context);
  }

  /**
   * Aucun webhook Orange Money n’est accepté avant validation de son protocole.
   *
   * @returns Toujours `false` tant que la vérification n’est pas implémentée.
   */
  verifySignature(): boolean {
    return false;
  }
}

/**
 * Refuse un appel vers un fournisseur dont le protocole n’est pas confirmé.
 *
 * @param providerCode Identité stable du fournisseur.
 * @param context Contexte de connexion établi par le moteur de routage.
 * @returns Erreur normalisée permanente, sans effet réseau.
 */
function unverifiedProviderResult(
  providerCode: string,
  context: IntegrationContext,
): IntegrationResult {
  if (!context.connection.accessConfirmed) {
    throw new IntegrationAccessNotConfirmedError(
      providerCode,
      context.connection.code,
    );
  }
  return {
    status: 'rejected',
    error: {
      code: 'provider_protocol_unverified',
      message: 'Le protocole de ce fournisseur n’est pas encore vérifié.',
    },
  };
}
