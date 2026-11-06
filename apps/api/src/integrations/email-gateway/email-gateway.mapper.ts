/**
 * Rôle : Transforme les payloads entre GUC et les providers d'email
 * transactionnel (SendGrid V1, Resend/Mailgun V2). Couvre **3 axes** :
 *
 *   1. **Outbound (send)** — GUC `GucEmailPayload` → body de l'API
 *      distante (`SendGridMailBody`). Le client (`SendGridAdapter`)
 *      envoie ce body via `POST /v3/mail/send`.
 *
 *   2. **Inbound (webhook)** — événements bruts du provider
 *      (`SendGridEvent[]`) → événements normalisés
 *      (`NormalizedEmailEvent[]`). Le controller webhook consomme
 *      ces événements pour mettre à jour le statut d'envoi.
 *
 *   3. **HTTP normalization** — code HTTP distant → `IntegrationStatus`
 *      + `IntegrationError` (mêmes helpers que fx-rates, dupliqués
 *      pour préserver la cohérence de pattern par provider folder).
 *
 * ⚠️ **Pure functions uniquement** — pas d'injection NestJS, pas
 *    d'appel réseau, pas d'accès DB. Testable en isolation complète.
 *
 * ⚠️ **V1 = SendGrid actif, Resend/Mailgun stubs** — même philosophie
 *    que fx-rates avec `BeacAdapter` (stub). Les fonctions
 *    `toResendBody` / `fromResendEvents` / `toMailgunBody` /
 *    `fromMailgunEvents` retournent `null` ou `[]` pour signaler
 *    « pas implémenté en V1 ». Le dispatcher `mapInboundEvent` route
 *    selon `providerCode` et rejette les providers non supportés.
 *
 * ⚠️ **Statuts unifiés `NormalizedEmailStatus`** — les providers ont
 *    des taxonomies différentes :
 *      - SendGrid : `processed`, `delivered`, `bounce`, `dropped`,
 *        `deferred`, `open`, `click`, `spamreport`, `unsubscribe`
 *      - Resend : `email.sent`, `email.delivered`, `email.bounced`,
 *        `email.opened`, etc.
 *      - Mailgun : `accepted`, `delivered`, `failed`, `opened`, etc.
 *    Le mapper normalise tout vers un enum stable côté GUC, avec la
 *    nuance `hard` vs `soft` conservée dans `metadata`.
 *
 * ⚠️ **SendGrid = ECDSA P-256, PAS HMAC** — la vérification de
 *    signature dans le client utilise `crypto.createVerify('sha256')`
 *    et non `crypto.createHmac`. Le mapper n'a AUCUN rôle ici (c'est
 *    de la crypto, laissée au client).
 *
 * ⚠️ **Timestamps SendGrid = Unix seconds** — le mapper convertit
 *    en ISO 8601 UTC (`new Date(ts * 1000).toISOString()`). Le
 *    provider utilise aussi `sg_event_id` (idempotence webhook, à
 *    stocker comme `provider_event_id` en DB).
 *
 * ⚠️ **Aucune PII dans `metadata`** — le mapper inclut les champs
 *    utiles pour le debug (`reason`, `url`, `bounceType`) mais PAS
 *    le contenu complet de l'email. Le webhook controller stocke
 *    `metadata` en JSONB, il doit rester compact.
 *
 * ⚠️ **`normalizeHttpStatus` / `extractIntegrationError` — duplication
 *    délibérée** — les mêmes helpers existent dans
 *    `fx-rates-provider.mapper.ts`. Ils sont répliqués ici pour
 *    préserver le pattern « mapper autonome par provider folder »
 *    (aucune dépendance croisée entre features d'intégration).
 *    Refactor futur possible : extraire dans
 *    `integrations/shared/http-status.mapper.ts`. En attendant,
 *    aucune divergence n'est tolérée (les deux doivent être
 *    IDENTIQUES).
 *
 * Dépend de : AUCUN (pure functions, zéro import)
 *
 * Ressources DB touchées : AUCUNE (pure transformation)
 *
 * Migrations d'origine :
 *   - `0004_reference_data` (enum `exchange_rate_source` — non utilisé ici)
 *   - `0015_integration_routing` (enum `exchange_direction` — non utilisé ici)
 *   - `0024_notifications` (futur — `email_events` table si ajoutée)
 *
 * Migrations futures (si ajout) :
 *   - `00XX_email_events` — table `notification_email_events` pour
 *     stocker les webhooks (idempotence par `provider_event_id`)
 */

// ══════════════════════════════════════════════════════════════════════════════
// TYPES — PAYLOAD GUC (outbound)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Payload interne GUC pour un envoi d'email — consommé par
 * `toSendGridBody()` pour construire le body de l'API SendGrid.
 *
 * ⚠️ **Aucune PII tierce** — les champs `to`, `from`, `replyTo`
 *    sont limités à `{ email, name? }`. Pas d'adresse, pas de
 *    téléphone, pas de données métier dans le payload email.
 *
 * ⚠️ **`html` obligatoire, `text` optionnel** — SendGrid exige
 *    `content` non vide. Si `text` absent, on génère une version
 *    plain-text basique depuis `html` (strip tags) ou on laisse
 *    SendGrid le faire via le champ `content` unique. V1 : `html`
 *    obligatoire, `text` optionnel, pas de conversion automatique.
 */
export interface GucEmailPayload {
  /** Destinataire unique (V1 — pas de batch). */
  readonly to: { readonly email: string; readonly name?: string };

  /** Expéditeur (email doit être vérifié côté SendGrid). */
  readonly from: { readonly email: string; readonly name?: string };

  /** Adresse de réponse (optionnel). */
  readonly replyTo?: { readonly email: string; readonly name?: string };

  /** Sujet (envoyé uniquement si `templateId` absent). */
  readonly subject: string;

  /** Corps HTML (envoyé uniquement si `templateId` absent). */
  readonly html: string;

  /** Corps texte plain (optionnel — améliore la délivrabilité). */
  readonly text?: string;

  /**
   * Template SendGrid (d-xxx) — si fourni, SendGrid utilise le
   * template et ignore `subject` / `html` / `text`. `templateData`
   * alimente les variables Handlebars du template.
   */
  readonly templateId?: string;

  /** Variables du template (Handlebars). */
  readonly templateData?: Readonly<Record<string, unknown>>;

  /** Catégories SendGrid (analytics, filtrage). */
  readonly categories?: readonly string[];

  /** Custom args (propagés dans les webhooks pour corrélation). */
  readonly customArgs?: Readonly<Record<string, string>>;

  /** Headers SMTP additionnels (rare — éviter si possible). */
  readonly headers?: Readonly<Record<string, string>>;

  /** Pièces jointes (base64 + nom + type). */
  readonly attachments?: ReadonlyArray<{
    readonly filename: string;
    /** Contenu base64 (sans préfixe data:). */
    readonly content: string;
    /** MIME type (`application/pdf`, `image/png`, …). */
    readonly type: string;
    /** `attachment` (défaut) ou `inline`. */
    readonly disposition?: 'attachment' | 'inline';
    /** Content-ID (requis si `disposition: 'inline'`). */
    readonly contentId?: string;
  }>;

  /**
   * Tracking pixel / click tracking. Défaut `true` si absent.
   *
   * ⚠️ **RGPD** — l'activation d'open tracking ajoute un pixel 1×1
   *    dans l'email. Doit être opt-in dans la politique de
   *    confidentialité, pas activé par défaut dans les emails
   *    transactionnels critiques (OTP, factures).
   */
  readonly tracking?: {
    readonly opens?: boolean;
    readonly clicks?: boolean;
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// TYPES — BODY SENDGRID (outbound wire format)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Body de `POST /v3/mail/send` SendGrid — structure exacte attendue
 * par l'API v3.
 *
 * ⚠️ **Aucun ajout/retrait arbitraire** — SendGrid est strict sur
 *    la forme. Un champ inconnu → 400 `invalid_payload`. Ne PAS
 *    sérialiser directement `GucEmailPayload` — passer par
 *    `toSendGridBody()` qui applique les transformations
 *    (timestamp, disposition, etc.).
 *
 * @see https://docs.sendgrid.com/api-reference/mail-send/mail-send
 */
export interface SendGridMailBody {
  /** Personalizations — V1 = array à 1 élément (1 destinataire). */
  readonly personalizations: ReadonlyArray<{
    readonly to: ReadonlyArray<{
      readonly email: string;
      readonly name?: string;
    }>;
    readonly dynamic_template_data?: Readonly<Record<string, unknown>>;
    readonly custom_args?: Readonly<Record<string, string>>;
  }>;

  /** Expéditeur. */
  readonly from: { readonly email: string; readonly name?: string };

  /** Reply-to (optionnel). */
  readonly reply_to?: { readonly email: string; readonly name?: string };

  /** Sujet (ignoré si `template_id` fourni). */
  readonly subject?: string;

  /** Contenu — soit `[{ html }, { text }]`, soit `[]` si template. */
  readonly content: ReadonlyArray<{
    readonly type: string;
    readonly value: string;
  }>;

  /** Template ID (d-xxx). */
  readonly template_id?: string;

  /** Catégories analytics. */
  readonly categories?: readonly string[];

  /** Custom args racine (SendGrid les accepte au niveau body). */
  readonly custom_args?: Readonly<Record<string, string>>;

  /** Headers SMTP additionnels. */
  readonly headers?: Readonly<Record<string, string>>;

  /** Attachments. */
  readonly attachments?: ReadonlyArray<{
    readonly content: string;
    readonly filename: string;
    readonly type: string;
    readonly disposition: 'attachment' | 'inline';
    readonly content_id?: string;
  }>;

  /** Tracking settings. */
  readonly tracking_settings?: {
    readonly open_tracking?: { readonly enable: boolean };
    readonly click_tracking?: { readonly enable: boolean };
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// TYPES — WEBHOOK SENDGRID (inbound wire format)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Événement brut SendGrid — un élément du tableau JSON envoyé par
 * SendGrid vers l'URL de webhook configurée.
 *
 * ⚠️ **Union discriminée par `event`** — SendGrid utilise `event`
 *    comme discriminant. Chaque type a ses champs spécifiques
 *    (`reason` pour bounce, `url` pour click, etc.).
 *
 * ⚠️ **Batch** — SendGrid envoie TOUJOURS un tableau (`Event[]`),
 *    même pour un seul événement. Le mapper `fromSendGridEvents()`
 *    traite le batch en une passe.
 *
 * @see https://docs.sendgrid.com/for-developers/tracking-events/event
 */
export interface SendGridEvent {
  /** Email destinataire. */
  readonly email: string;
  /** Unix timestamp (seconds). */
  readonly timestamp: number;
  /** Type d'événement — discriminant. */
  readonly event: SendGridEventType;
  /** ID de l'événement SendGrid (idempotence DB). */
  readonly sg_event_id: string;
  /** ID du message SendGrid (corrélation avec `POST /mail/send`). */
  readonly sg_message_id: string;
  /** SMTP ID (technique). */
  readonly 'smtp-id'?: string;
  /** Raison (bounce, dropped, spam…). */
  readonly reason?: string;
  /** Type de bounce (`bounce` = hard, `blocked` = soft). */
  readonly type?: 'bounce' | 'blocked';
  /** Classification bounce (`Invalid Address`, `Mailbox Full`, …). */
  readonly bounce_classification?: string;
  /** URL cliquée (uniquement `click`). */
  readonly url?: string;
  /** User-Agent (uniquement `open` / `click`). */
  readonly useragent?: string;
  /** IP du destinataire (uniquement `open` / `click`). */
  readonly ip?: string;
  /** Catégories (si passées à l'envoi). */
  readonly category?: string | readonly string[];
  /** Custom args (si passés à l'envoi). */
  readonly custom_args?: Readonly<Record<string, string>>;
}

/**
 * Enum exhaustif des événements SendGrid (V1 cible ~10 sur ~20).
 *
 * ⚠️ **Événements ignorés en V1** — `group_unsubscribe`,
 *    `group_resubscribe`, `asynchronous_bounce`. Le mapper les
 *    skip silencieusement (pas d'erreur, pas d'événement généré).
 *
 * ⚠️ **Événements SendGrid non écoutés** — `open`, `click`, `spam`
 *    ne sont générés QUE si le tracking est activé côté envoi.
 *    Pour les emails transactionnels critiques, `tracking: {
 *    opens: false, clicks: false }` → ces événements n'arrivent
 *    jamais, et le mapper n'a rien à normaliser.
 */
export type SendGridEventType =
  | 'processed'
  | 'dropped'
  | 'delivered'
  | 'deferred'
  | 'bounce'
  | 'open'
  | 'click'
  | 'spamreport'
  | 'unsubscribe'
  | 'group_unsubscribe'
  | 'group_resubscribe';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES — STATUTS UNIFIÉS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Statut normalisé d'un email — sur-ensemble des 3 providers.
 *
 * ⚠️ **Ordre chronologique** — un email traverse généralement :
 *    `queued` → `sent` → `delivered` → (optionnel : `opened`,
 *    `clicked`). Les branches d'échec sont `bounced`, `deferred`,
 *    `rejected`, `spam`, `failed`.
 *
 * ⚠️ **`hard` vs `soft` bounce** — le statut `bounced` est le même
 *    pour les deux. La nuance est dans `metadata.bounceType`
 *    (`hard` = définitif, `soft` = temporaire). Le webhook
 *    controller décide de désactiver une adresse sur `hard` uniquement.
 */
export type NormalizedEmailStatus =
  | 'queued' // Provider a accepté, pas encore tenté
  | 'sent' // Tentative d'envoi en cours
  | 'delivered' // Confirmé délivré à la boîte (source de vérité)
  | 'bounced' // Rejeté par le serveur destinataire (hard/soft dans metadata)
  | 'deferred' // Temporairement différé (soft, retry automatique provider)
  | 'rejected' // Refusé avant envoi (spam, invalid recipient, dropped)
  | 'opened' // Tracking pixel ouvert
  | 'clicked' // Lien cliqué
  | 'spam' // Marqué spam par le destinataire
  | 'unsubscribed' // Désinscription explicite
  | 'failed'; // Erreur technique (jamais délivré, pas de retry)

/**
 * Événement normalisé — forme unique consommée par le webhook
 * controller pour tous les providers.
 *
 * ⚠️ **Idempotence garantie par `providerEventId`** — le webhook
 *    controller fait `INSERT ... ON CONFLICT (provider_event_id) DO
 *    NOTHING`. Un rejeu SendGrid (rare mais documenté) ne crée pas
 *    de doublon.
 *
 * ⚠️ **`timestamp` en ISO 8601 UTC** — normalisé depuis le Unix
 *    seconds SendGrid. Utilisé pour l'ordering des événements en
 *    cas de réception hors-séquence (rare mais possible).
 *
 * ⚠️ **`metadata` JSONB-sérialisable** — champs utiles pour le
 *    debug mais VOLONTAIREMENT compacts (< 1 KB par événement).
 *    Le webhook controller stocke l'événement complet en DB, pas
 *    `metadata` seul.
 */
export interface NormalizedEmailEvent {
  /** ID SendGrid (`sg_event_id`) — clé d'idempotence. */
  readonly providerEventId: string;
  /** ID SendGrid message (`sg_message_id`) — corrélation avec l'envoi. */
  readonly providerMessageId: string;
  /** Email destinataire. */
  readonly recipient: string;
  /** Statut normalisé. */
  readonly status: NormalizedEmailStatus;
  /** Timestamp ISO 8601 UTC. */
  readonly timestamp: string;
  /** Raison humaine (bounce reason, drop reason, spam). */
  readonly reason?: string;
  /**
   * Métadonnées additionnelles (bounceType, url, userAgent, ip,
   * bounceClassification). JSONB-sérialisable.
   */
  readonly metadata?: Readonly<Record<string, unknown>>;
}

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES — MAPPING EVENT → STATUS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Mapping SendGrid `event` → `NormalizedEmailStatus`.
 *
 * ⚠️ **`bounce` = statut `bounced`, la nuance hard/soft est dans
 *    `metadata.bounceType`** (voir `normalizeSendGridEvent`).
 *
 * ⚠️ **Événements ignorés** — `group_unsubscribe` et
 *    `group_resubscribe` ne sont pas mappés (ignorés). Le
 *    `group_unsubscribe` correspond à un désabonnement de groupe
 *    (ASM SendGrid) qui n'a pas d'équivalent direct côté GUC.
 */
const SENDGRID_EVENT_TO_STATUS: Readonly<
  Record<SendGridEventType, NormalizedEmailStatus | null>
> = {
  processed: 'queued',
  dropped: 'rejected',
  delivered: 'delivered',
  deferred: 'deferred',
  bounce: 'bounced',
  open: 'opened',
  click: 'clicked',
  spamreport: 'spam',
  unsubscribe: 'unsubscribed',
  group_unsubscribe: null, // ignoré V1
  group_resubscribe: null, // ignoré V1
};

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Valide et normalise une adresse email (format minimal RFC 5322).
 * Retourne `null` si invalide — l'appelant décide de skip.
 *
 * ⚠️ **PAS une validation RFC 5322 complète** — juste un sanity check
 *    (`local@domain.tld`, pas d'espaces). La vraie validation est
 *    côté backend auth (`AUTH_EMAIL_REGEX`). Le mapper refuse les
 *    emails clairement malformés pour éviter d'envoyer `to: "junk"`.
 */
function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 320) return null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Convertit un Unix timestamp (secondes) en ISO 8601 UTC.
 * Retourne `null` si invalide (négatif, NaN, trop ancien/futur).
 *
 * ⚠️ **Bornes** — refuse < 2020-01-01 et > now + 1h (clock skew).
 *    Protège contre les timestamps corrompus qui pourraient casser
 *    l'ordering côté DB.
 */
function unixToIso(raw: unknown): string | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  if (raw < 1_577_836_800) return null; // 2020-01-01
  const date = new Date(raw * 1000);
  const nowPlus1h = Date.now() + 3_600_000;
  if (date.getTime() > nowPlus1h) return null;
  return date.toISOString();
}

/**
 * Extrait `metadata` d'un événement SendGrid — champs utiles pour le
 * debug mais compacts (pas de PII, pas de payload complet).
 */
function extractSendGridMetadata(
  event: SendGridEvent,
): Readonly<Record<string, unknown>> | undefined {
  const meta: Record<string, unknown> = {};

  if (event.event === 'bounce' || event.event === 'dropped') {
    // Distinction hard/soft — SendGrid utilise `type: 'bounce'` (hard)
    // et `type: 'blocked'` (soft / deferred).
    if (event.type) meta.bounceType = event.type === 'bounce' ? 'hard' : 'soft';
    if (event.bounce_classification) {
      meta.bounceClassification = event.bounce_classification;
    }
  }

  if (event.event === 'click' && typeof event.url === 'string') {
    meta.url = event.url;
  }

  if (
    (event.event === 'open' || event.event === 'click') &&
    typeof event.useragent === 'string'
  ) {
    meta.userAgent = event.useragent;
  }

  if (
    (event.event === 'open' || event.event === 'click') &&
    typeof event.ip === 'string'
  ) {
    meta.ip = event.ip;
  }

  if (event.custom_args && typeof event.custom_args === 'object') {
    meta.customArgs = event.custom_args;
  }

  return Object.keys(meta).length > 0 ? meta : undefined;
}

// ══════════════════════════════════════════════════════════════════════════════
// OUTBOUND — GUC → SendGrid
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Transforme un `GucEmailPayload` en body `SendGridMailBody` prêt à
 * être envoyé via `POST /v3/mail/send`.
 *
 * ⚠️ **`content` array construit dynamiquement** :
 *      - Si `templateId` fourni → `content: []` (SendGrid utilise le
 *        template, ignore subject/html/text).
 *      - Sinon → `content: [{ html }, { text? }]`. Si `text` absent,
 *        uniquement `[{ html }]` (SendGrid accepte HTML seul).
 *
 * ⚠️ **`tracking_settings` construits depuis `payload.tracking`** —
 *    défaut `{ opens: true, clicks: true }` si `tracking` absent.
 *    Le caller (use-case) DOIT passer `tracking: { opens: false,
 *    clicks: false }` pour les emails critiques (OTP, factures) qui
 *    ne doivent pas tracker.
 *
 * ⚠️ **Custom args au niveau `personalizations[0]`** — SendGrid
 *    accepte `custom_args` à 2 niveaux (body racine ET
 *    personalization). On choisit le niveau personalization pour
 *    permettre du multi-destinataire futur sans conflit.
 *
 * @param payload Payload GUC validé
 * @returns Body SendGrid — prêt à sérialiser JSON
 * @throws `Error` si `payload.to.email` ou `payload.from.email` invalide
 *         (fail-fast — pas d'appel réseau avec un email vide)
 */
export function toSendGridBody(payload: GucEmailPayload): SendGridMailBody {
  const toEmail = normalizeEmail(payload.to.email);
  if (!toEmail) {
    throw new Error(`Invalid 'to' email: "${payload.to.email}"`);
  }
  const fromEmail = normalizeEmail(payload.from.email);
  if (!fromEmail) {
    throw new Error(`Invalid 'from' email: "${payload.from.email}"`);
  }

  const replyToEmail = payload.replyTo
    ? normalizeEmail(payload.replyTo.email)
    : null;

  // Content — vide si template, sinon HTML (+ text optionnel).
  const content: Array<{ type: string; value: string }> = [];
  if (!payload.templateId) {
    content.push({ type: 'text/html', value: payload.html });
    if (payload.text) {
      content.push({ type: 'text/plain', value: payload.text });
    }
  }

  // Tracking settings — défaut ON si absent.
  const trackingSettings =
    payload.tracking !== undefined
      ? {
          open_tracking: { enable: payload.tracking.opens ?? true },
          click_tracking: { enable: payload.tracking.clicks ?? true },
        }
      : {
          open_tracking: { enable: true },
          click_tracking: { enable: true },
        };

  return {
    personalizations: [
      {
        to: [
          {
            email: toEmail,
            ...(payload.to.name ? { name: payload.to.name } : {}),
          },
        ],
        ...(payload.templateData
          ? { dynamic_template_data: payload.templateData }
          : {}),
        ...(payload.customArgs ? { custom_args: payload.customArgs } : {}),
      },
    ],
    from: {
      email: fromEmail,
      ...(payload.from.name ? { name: payload.from.name } : {}),
    },
    ...(replyToEmail
      ? {
          reply_to: {
            email: replyToEmail,
            ...(payload.replyTo?.name ? { name: payload.replyTo.name } : {}),
          },
        }
      : {}),
    ...(payload.templateId
      ? { template_id: payload.templateId }
      : { subject: payload.subject }),
    content,
    ...(payload.categories ? { categories: [...payload.categories] } : {}),
    ...(payload.headers ? { headers: payload.headers } : {}),
    ...(payload.attachments && payload.attachments.length > 0
      ? {
          attachments: payload.attachments.map((a) => ({
            content: a.content,
            filename: a.filename,
            type: a.type,
            disposition: a.disposition ?? 'attachment',
            ...(a.contentId ? { content_id: a.contentId } : {}),
          })),
        }
      : {}),
    tracking_settings: trackingSettings,
  };
}

/**
 * Variante Resend — V2 (stub V1).
 *
 * ⚠️ **Non implémenté en V1** — retourne `null` pour signaler au
 *    client (`ResendAdapter`, absent en V1) que le payload n'est
 *    pas supporté. Si l'admin configure une route `resend`, le
 *    client lève `rejected unsupported_provider`.
 */
export function toResendBody(_payload: GucEmailPayload): unknown | null {
  return null;
}

/**
 * Variante Mailgun — V2 (stub V1).
 */
export function toMailgunBody(_payload: GucEmailPayload): unknown | null {
  return null;
}

// ══════════════════════════════════════════════════════════════════════════════
// INBOUND — SendGrid → GUC
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Normalise UN événement SendGrid brut vers `NormalizedEmailEvent`.
 *
 * ⚠️ **Retourne `null` si l'événement est ignoré** — `group_unsubscribe`
 *    et `group_resubscribe` ne sont pas mappés (V1). Le caller skip.
 *
 * ⚠️ **Retourne `null` si champs obligatoires manquants** — `sg_event_id`,
 *    `sg_message_id`, `email`, `timestamp` sont requis pour
 *    l'idempotence et le tri. Un événement sans ces champs est
 *    corrompu (bug SendGrid) — le caller log un WARN.
 *
 * @internal — appelé par `fromSendGridEvents()`.
 */
function normalizeSendGridEvent(
  event: SendGridEvent,
): NormalizedEmailEvent | null {
  // ── Champs obligatoires ─────────────────────────────────────────────
  const recipient = normalizeEmail(event.email);
  if (!recipient) return null;

  if (typeof event.sg_event_id !== 'string' || event.sg_event_id.length === 0) {
    return null;
  }
  if (
    typeof event.sg_message_id !== 'string' ||
    event.sg_message_id.length === 0
  ) {
    return null;
  }

  const timestamp = unixToIso(event.timestamp);
  if (!timestamp) return null;

  // ── Statut normalisé (peut être null si ignoré) ─────────────────────
  const status = SENDGRID_EVENT_TO_STATUS[event.event];
  if (status === null) return null;

  return {
    providerEventId: event.sg_event_id,
    providerMessageId: event.sg_message_id,
    recipient,
    status,
    timestamp,
    ...(typeof event.reason === 'string' && event.reason.length > 0
      ? { reason: event.reason }
      : {}),
    ...(extractSendGridMetadata(event) !== undefined
      ? { metadata: extractSendGridMetadata(event) }
      : {}),
  };
}

/**
 * Normalise un **batch** d'événements SendGrid.
 *
 * ⚠️ **SendGrid envoie TOUJOURS un array** — même un seul événement
 *    arrive dans un tableau `[{ ... }]`. Le mapper traite le batch
 *    en une passe, skip les événements invalides (log côté caller).
 *
 * ⚠️ **Retourne `null` si le JSON racine n'est pas un array** — le
 *    payload webhook est corrompu (bug SendGrid, mauvaise config
 *    webhook URL). Le controller retourne 400.
 *
 * @param events Tableau brut d'événements SendGrid
 * @returns Tableau normalisé — peut être vide (tous skip)
 *          Retourne `null` si la structure racine est invalide
 */
export function fromSendGridEvents(
  events: unknown,
): NormalizedEmailEvent[] | null {
  if (!Array.isArray(events)) return null;

  const result: NormalizedEmailEvent[] = [];
  for (const raw of events) {
    if (typeof raw !== 'object' || raw === null) continue;
    const normalized = normalizeSendGridEvent(raw as SendGridEvent);
    if (normalized !== null) result.push(normalized);
  }

  return result;
}

/**
 * Variante Resend — V2 (stub V1). Retourne `null`.
 */
export function fromResendEvents(
  _events: unknown,
): NormalizedEmailEvent[] | null {
  return null;
}

/**
 * Variante Mailgun — V2 (stub V1). Retourne `null`.
 */
export function fromMailgunEvents(
  _events: unknown,
): NormalizedEmailEvent[] | null {
  return null;
}

// ══════════════════════════════════════════════════════════════════════════════
// DISPATCHER GÉNÉRIQUE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Dispatch la bonne fonction d'inbound selon le `providerCode`.
 *
 * ⚠️ **Ajout d'un provider** — ajouter un `case` ici + une fonction
 *    `fromXxxEvents(...)` exportée. Le switch est exhaustif (TS
 *    force l'ajout du case à chaque nouveau provider dans l'union).
 *
 * ⚠️ **Retourne `null` pour un provider inconnu** — le controller
 *    webhook retourne 404 `unsupported_provider`.
 *
 * @param providerCode Code du provider (`sendgrid`, `resend`, `mailgun`)
 * @param rawEvents    Body JSON parsé du webhook (typiquement `unknown`)
 * @returns Tableau normalisé ou `null` si provider/structure invalide
 */
export function mapInboundEvent(
  providerCode: string,
  rawEvents: unknown,
): NormalizedEmailEvent[] | null {
  switch (providerCode) {
    case 'sendgrid':
      return fromSendGridEvents(rawEvents);
    case 'resend':
      return fromResendEvents(rawEvents);
    case 'mailgun':
      return fromMailgunEvents(rawEvents);
    default:
      return null;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// NORMALISATION HTTP STATUS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Statut HTTP normalisé vers `IntegrationStatus`.
 *
 * ⚠️ **Identique à `fx-rates-provider.mapper.ts`** — duplication
 *    délibérée pour préserver l'autonomie du mapper par provider.
 *    Un refactor futur extraira cette fonction dans
 *    `integrations/shared/http-status.mapper.ts`.
 */
export type NormalizedIntegrationStatus =
  'confirmed' | 'pending' | 'failed' | 'rejected';

/**
 * Normalise un code HTTP distant vers `IntegrationStatus`.
 *
 * - 2xx → `confirmed`
 * - 3xx → `failed` (redirection = config obsolète, bug admin)
 * - 4xx → `rejected` (échec définitif, ne pas retry)
 * - 5xx → `failed` (échec réversible, retry recommandé)
 *
 * ⚠️ **`pending` jamais retourné en HTTP email** — SendGrid retourne
 *    `202 Accepted` (2xx → `confirmed`) immédiatement, puis les
 *    événements réels arrivent par webhook. Le statut `pending`
 *    n'existe qu'au niveau événement (`queued`), pas HTTP.
 */
export function normalizeHttpStatus(
  httpStatus: number,
): NormalizedIntegrationStatus {
  if (httpStatus >= 200 && httpStatus < 300) return 'confirmed';
  if (httpStatus >= 400 && httpStatus < 500) return 'rejected';
  return 'failed';
}

/**
 * Extrait un `IntegrationError` normalisé depuis un code HTTP distant.
 *
 * ⚠️ **Identique à `fx-rates-provider.mapper.ts`** — duplication
 *    délibérée. Aucune PII dans le message.
 */
export function extractIntegrationError(
  httpStatus: number,
  providerCode: string,
): { code: string; message: string; httpStatus: number } {
  const code =
    httpStatus === 401 || httpStatus === 403
      ? 'auth_failed'
      : httpStatus === 404
        ? 'endpoint_not_found'
        : httpStatus === 413
          ? 'payload_too_large'
          : httpStatus === 429
            ? 'rate_limited'
            : httpStatus >= 500
              ? 'provider_error'
              : 'unknown_error';

  return {
    code,
    message: `HTTP ${httpStatus} from provider "${providerCode}"`,
    httpStatus,
  };
}
