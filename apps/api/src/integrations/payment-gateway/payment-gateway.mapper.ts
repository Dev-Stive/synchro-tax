/**
 * Contrats d’échange et normalisation stricte de NotchPay.
 *
 * Le mapper ne fait aucun appel réseau ni accès à la base. Il ne conserve
 * pas le payload brut : les webhooks ne doivent garder que les métadonnées
 * nécessaires à la corrélation et à l’audit d’une charge.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

/** Statuts normalisés partagés par les workflows de paiement GUC. */
export type PaymentStatus =
  'pending' | 'succeeded' | 'failed' | 'expired' | 'refunded';

/** Alias conservé pour les contrats NotchPay déjà consommés par le dépôt. */
export type NotchPayPaymentStatus = PaymentStatus;

/** Paiement normalisé commun aux parcours de paiement. */
export interface PaymentTransaction {
  /** Référence marchande fournie lors de la création. */
  reference: string;
  /** État normalisé; inconnu si le fournisseur renvoie une valeur non documentée. */
  status: NotchPayPaymentStatus;
  /** Montant distant sous forme décimale, sans conversion flottante. */
  amount: string;
  /** Devise ISO 4217. */
  currency: string;
}

/** Champs spécifiques NotchPay, ajoutés après validation de son protocole. */
export interface NotchPayPayment extends PaymentTransaction {
  /** URL HTTPS hébergée par le prestataire, uniquement à l’initialisation. */
  authorizationUrl?: string;
}

/** Événement minimal extrait du corps brut d’un webhook. */
export interface NotchPayWebhookEvent {
  /** Identifiant fournisseur stable, ou empreinte du corps brut. */
  eventId: string;
  /** Type d’événement reçu, tronqué à la limite du schéma SQL. */
  eventType: string;
  /** Paiement mentionné par l’événement. */
  payment: NotchPayPayment;
}

/** Événement de paiement normalisé et indépendant du fournisseur. */
export interface PaymentWebhookEvent {
  /** Identifiant fournisseur stable ou empreinte SHA-256 du corps brut. */
  eventId: string;
  /** Type d’événement compact, borné à la limite du schéma SQL. */
  eventType: string;
  /** État et données minimales de la transaction concernée. */
  payment: PaymentTransaction;
}

/** Schéma de l’objet JSON du webhook; la forme imbriquée est normalisée ci-dessous. */
const webhookObjectSchema = z.looseObject({
  id: z.string().min(1).max(255).optional(),
  event: z.string().min(1).max(160),
  data: z.record(z.string(), z.unknown()).optional(),
  transaction: z.record(z.string(), z.unknown()).optional(),
});

/** Schéma minimal d’une transaction NotchPay. */
const transactionSchema = z.looseObject({
  reference: z.string().min(1).max(255),
  status: z.string().min(1).max(80),
  amount: z.union([z.string(), z.number()]),
  currency: z.string().length(3),
  authorization_url: z.url().optional(),
  authorizationUrl: z.url().optional(),
});

/**
 * Convertit un statut distant connu vers l’état interne.
 *
 * Les valeurs inconnues échouent explicitement : un statut inédit ne peut
 * jamais être interprété comme un paiement réussi.
 *
 * @param status Statut distant observé.
 * @returns État normalisé, ou `null` si sa signification n’est pas connue.
 */
export function normalizePaymentStatus(status: unknown): PaymentStatus | null {
  if (typeof status !== 'string') return null;
  switch (status.trim().toLowerCase()) {
    case 'pending':
    case 'processing':
    case 'initiated':
    case 'open':
      return 'pending';
    case 'complete':
    case 'completed':
    case 'successful':
    case 'succeeded':
    case 'paid':
      return 'succeeded';
    case 'failed':
    case 'rejected':
      return 'failed';
    case 'expired':
    case 'cancelled':
    case 'canceled':
      return 'expired';
    case 'refunded':
      return 'refunded';
    default:
      return null;
  }
}

/** Compatibilité du mapper spécifique NotchPay avec les appels existants. */
export const normalizeNotchPayStatus = normalizePaymentStatus;

/**
 * Normalise un objet transaction distant sans conserver ses données libres.
 *
 * @param value Objet transaction ou réponse fournisseur.
 * @returns Référence, état, montant et devise strictement typés.
 * @throws Error si l’objet est incomplet ou contient un statut inconnu.
 */
export function mapNotchPayPayment(value: unknown): NotchPayPayment {
  const parsed = transactionSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error('notchpay_response_invalid');
  }
  const status = normalizeNotchPayStatus(parsed.data.status);
  if (!status) throw new Error('notchpay_status_unknown');
  const amount =
    typeof parsed.data.amount === 'number'
      ? String(parsed.data.amount)
      : parsed.data.amount;
  if (!/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/.test(amount)) {
    throw new Error('notchpay_amount_invalid');
  }
  const authorizationUrl =
    parsed.data.authorization_url ?? parsed.data.authorizationUrl;
  if (
    authorizationUrl !== undefined &&
    new URL(authorizationUrl).protocol !== 'https:'
  ) {
    throw new Error('notchpay_checkout_url_invalid');
  }
  return {
    reference: parsed.data.reference,
    status,
    amount,
    currency: parsed.data.currency.toUpperCase(),
    ...(authorizationUrl ? { authorizationUrl } : {}),
  };
}

/**
 * Extrait le paiement depuis l’enveloppe de webhook prise en charge.
 *
 * @param body Objet JSON déjà parsé depuis le corps brut.
 * @param rawBody Octets exacts reçus, utilisés comme identifiant de repli.
 * @returns Événement compact prêt à être corrélé et persisté.
 * @throws Error si la structure ou les champs métier sont invalides.
 */
export function mapNotchPayWebhook(
  body: unknown,
  rawBody: Buffer,
): NotchPayWebhookEvent {
  const parsed = webhookObjectSchema.safeParse(body);
  if (!parsed.success) throw new Error('notchpay_webhook_invalid');

  const transaction =
    parsed.data.transaction ??
    parsed.data.data?.transaction ??
    parsed.data.data;
  const payment = mapNotchPayPayment(transaction);
  const eventId =
    parsed.data.id ?? createHash('sha256').update(rawBody).digest('hex');
  return {
    eventId: eventId.slice(0, 255),
    eventType: parsed.data.event.slice(0, 160),
    payment,
  };
}

/**
 * Délègue la normalisation à un mapper fournisseur vérifié.
 *
 * Aucun fournisseur n’est activé implicitement : l’absence de protocole
 * documenté produit une erreur explicite et ne peut pas valider une charge.
 *
 * @param providerCode Code du fournisseur issu de la charge en base.
 * @param body Objet JSON non fiable.
 * @param rawBody Octets exacts utilisés pour l’idempotence.
 * @returns Événement de paiement normalisé.
 * @throws Error si le fournisseur n’a pas encore de contrat webhook implémenté.
 */
export function mapPaymentWebhook(
  providerCode: string,
  body: unknown,
  rawBody: Buffer,
): PaymentWebhookEvent {
  switch (providerCode) {
    case 'notchpay':
      return mapNotchPayWebhook(body, rawBody);
    case 'mtn_momo_cm':
    case 'orange_money_cm':
      throw new Error('payment_webhook_protocol_unverified');
    default:
      throw new Error('payment_webhook_provider_unsupported');
  }
}

/**
 * Vérifie `X-Notch-Signature` par HMAC-SHA256 sur les octets bruts.
 *
 * @param rawBody Corps exact envoyé par NotchPay.
 * @param signature Valeur de l’en-tête signature.
 * @param secret Clé de signature résolue depuis Vault.
 * @returns `true` uniquement pour une signature hexadécimale correcte.
 */
export function verifyNotchPaySignature(
  rawBody: Buffer,
  signature: string | undefined,
  secret: string,
): boolean {
  if (
    rawBody.length === 0 ||
    !signature ||
    secret.length === 0 ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    return false;
  }
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const received = Buffer.from(signature, 'hex');
  return (
    received.length === expected.length && timingSafeEqual(expected, received)
  );
}

/**
 * Valide les deux secrets requis dans la valeur JSON conservée dans Vault.
 *
 * @param raw Secret déchiffré, jamais journalisé.
 * @returns Clés API et webhook isolées dans la mémoire de l’appelant.
 * @throws Error si le coffre contient un format invalide.
 */
export function parseNotchPayCredentials(raw: string): {
  apiKey: string;
  webhookSecret: string;
} {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('notchpay_credentials_invalid');
  }
  const parsed = z
    .object({
      apiKey: z.string().min(1),
      webhookSecret: z.string().min(1),
    })
    .strict()
    .safeParse(value);
  if (!parsed.success) throw new Error('notchpay_credentials_invalid');
  return parsed.data;
}
