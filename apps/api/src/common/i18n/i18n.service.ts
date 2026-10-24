/**
 * Rôle : Traduction des messages système de l'API (erreurs, confirmations,
 * fallback notifications) selon `users.locale` (fallback `fr`).
 *
 * Dépend de :
 *   - apps/api/messages/{fr,en,es,pt,ar}.json (catalogues, lus au démarrage)
 *
 * Ressources DB touchées : AUCUNE (le service ne fait pas de SQL).
 *   `users.locale` est fourni par l'appelant (typiquement
 *   `request.context.user.locale`).
 *
 * À respecter :
 *   - Codes d'erreur (`auth.invalid_credentials`) NON traduits : ce sont
 *     des identifiants stables exposés dans `problem.code`. Seuls les
 *     textes affichables (`problem.detail`, corps de notification) sont
 *     traduits.
 *   - Distinct de `message_templates` (DB, éditables en admin, par canal)
 *     et de `next-intl` (frontend, messages UI). Ce service couvre les
 *     messages système livrés avec le binaire.
 *   - Aucune dépendance Nest DB/Redis : module pur, testable en isolation.
 *   - Échoue au démarrage si AUCUN catalogue n'a pu être chargé.
 */

import { Injectable, Logger } from '@nestjs/common';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import type { AppConfiguration } from '../../config/configuration';

/**
 * Locales supportées par l'API.
 *
 * ⚠️ Doit rester synchronisé avec `locales WHERE is_enabled = true`
 * (migration 0003) et `apps/web/i18n/routing.ts`. Toute nouvelle locale
 * doit être ajoutée ici ET dans `locales` (seed) ET dans le frontend.
 *
 * Choix délibéré d'une constante (vs requête DB au démarrage) :
 *   - Les locales changent rarement (< 1×/an).
 *   - Évite une dépendance DB sur un module qui doit rester pur.
 *   - Un ajout de locale nécessite de toute façon un nouveau fichier JSON
 *     dans `apps/api/messages/` et un rebuild — pas de gain à lire la DB.
 */
export const SUPPORTED_LOCALES = ['fr', 'en', 'es', 'pt', 'ar'] as const;

/** Type union des locales supportées. */
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Locale par défaut — doit correspondre à `users.locale DEFAULT 'fr'`
 * (migration 0002) et à `locales` seed (`fr` is_enabled).
 */
export const DEFAULT_LOCALE: SupportedLocale = 'fr';

/**
 * Regex de format d'une locale, alignée sur `locales_code_check`
 * (migration 0003) : `^[a-z]{2,3}$`. Utilisée pour valider les entrées
 * avant lookup — on ne fait pas confiance à une chaîne arbitraire.
 */
const LOCALE_FORMAT = /^[a-z]{2,3}$/;

/**
 * Regex de placeholder `{name}` dans un template.
 * - `[a-zA-Z_]` en premier caractère (évite les placeholders numériques)
 * - `[a-zA-Z0-9_]*` ensuite
 * - Ne capture PAS les accolades échappées `\{foo\}` (pas de support
 *   d'échappement : les templates ne contiennent jamais d'accolade
 *   littérale à part les placeholders).
 */
const PLACEHOLDER = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;

/**
 * Paramètres d'interpolation. Les nombres sont acceptés pour éviter
 * `String(count)` systématique côté appelant.
 */
export type TranslationParams = Record<string, string | number>;

/**
 * Catalogue aplati : `{ 'errors.auth.invalid_credentials' → '...' }`.
 *
 * L'aplatissement est fait au chargement pour :
 *   - une lookup O(1) par clé à chaque appel (`Map.get`),
 *   - un JSON source lisible (imbriqué par domaine),
 *   - éviter de re-parcourir l'arbre à chaque `translate()`.
 */
type Catalog = ReadonlyMap<string, string>;

// ──────────────────────────────────────────────────────────────────────────────

/**
 * Service de traduction des messages système de l'API.
 *
 * Charge les catalogues au démarrage, les garde en mémoire, expose une
 * lookup O(1) avec fallback `locale demandée` → `fr` → `clé brute`.
 *
 * ⚠️ Pour les notifications métier, utiliser `message_templates` en base
 * (`SELECT ... WHERE code = $1 AND channel = $2 AND locale = $3 AND
 * is_active`). Ce service n'est que le **fallback** quand aucun template
 * n'est publié pour cette combinaison.
 */
@Injectable()
export class I18nService {
  private readonly logger = new Logger(I18nService.name);
  private readonly catalogs: Map<SupportedLocale, Catalog>;

  /**
   * @param config ConfigService typée sur `AppConfiguration`.
   *               `i18n.messagesDir` est optionnel ; s'il est absent,
   *               `resolveMessagesDir()` utilise sa chaîne de fallback
   *               (`cwd/messages` puis `__dirname/../../../messages`).
   */
  constructor(config: ConfigService<AppConfiguration, true>) {
    this.catalogs = new Map();
    const dir = this.resolveMessagesDir(
      config.get('i18n.messagesDir', { infer: true }),
    );
    this.logger.log(`Chargement des catalogues i18n depuis ${dir}`);

    for (const locale of SUPPORTED_LOCALES) {
      this.catalogs.set(locale, this.loadCatalog(dir, locale));
    }

    const loaded = [...this.catalogs.entries()].filter(
      ([, catalog]) => catalog.size > 0,
    );
    if (loaded.length === 0) {
      throw new Error(
        `[i18n] Aucun catalogue chargé depuis ${dir}. ` +
          `Vérifier que les fichiers ${SUPPORTED_LOCALES.map((l) => `${l}.json`).join(', ')} existent, ` +
          `ou définir API_MESSAGES_DIR.`,
      );
    }

    this.logger.log(
      `i18n prêt : ${loaded.map(([l, c]) => `${l}=${c.size}`).join(', ')} ` +
        `(${loaded.length}/${SUPPORTED_LOCALES.length} catalogues)`,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // API PUBLIQUE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Traduit une clé dans la locale demandée.
   *
   * Chaîne de fallback :
   *   1. Catalogue `locale`
   *   2. Catalogue `DEFAULT_LOCALE` (`fr`)
   *   3. Retour de la **clé brute** (jamais d'exception, jamais de vide)
   *
   * Ce comportement garantit qu'un client reçoit toujours une chaîne
   * affichable, même si une traduction a été oubliée. Une clé brute
   * (`'errors.auth.invalid_credentials'`) reste lisible par un développeur
   * en debug — et c'est un signal clair qu'il manque une entrée.
   *
   * @param key    Clé de traduction (dot-notation, ex. `'errors.auth.invalid_credentials'`)
   * @param locale Locale cible (sera normalisée : fallback `fr` si invalide)
   * @param params Substitutions `{name}`, `{count}`… (optionnel)
   * @returns Message traduit, ou `key` si introuvable
   *
   * @example
   * ```ts
   * i18n.translate('errors.auth.invalid_credentials', 'en');
   * // => 'Invalid email or password'
   *
   * i18n.translate('notifications.invoice.issued', 'fr', {
   *   number: 'FAC-2026-001',
   *   amount: '150 000 FCFA',
   * });
   * // => 'Votre facture FAC-2026-001 d'un montant de 150 000 FCFA a été émise.'
   *
   * i18n.translate('missing.key', 'fr');
   * // => 'missing.key'
   * ```
   */
  translate(key: string, locale: string, params?: TranslationParams): string {
    const template = this.lookup(key, locale);
    if (template === null) {
      this.logger.debug(`Clé i18n absente : "${key}" (locale="${locale}")`);
      return key;
    }
    return params ? interpolate(template, params) : template;
  }

  /**
   * Variante de `translate` retournant `null` si la clé n'existe dans
   * AUCUN catalogue (ni la locale demandée, ni `fr`).
   *
   * À utiliser quand l'appelant veut distinguer « traduction trouvée »
   * de « fallback sur la clé brute » — typiquement dans un worker qui
   * veut skipper l'envoi si le message n'est pas défini plutôt que
   * d'envoyer `'notifications.invoice.issued'` à l'utilisateur.
   *
   * @param key    Clé de traduction
   * @param locale Locale cible
   * @param params Substitutions optionnelles
   * @returns Message traduit, ou `null` si introuvable
   *
   * @example
   * ```ts
   * const body = i18n.translateOrNull('notifications.fallback', user.locale);
   * if (body === null) {
   *   logger.warn('Pas de fallback i18n — notification annulée');
   *   return;
   * }
   * ```
   */
  translateOrNull(
    key: string,
    locale: string,
    params?: TranslationParams,
  ): string | null {
    const template = this.lookup(key, locale);
    if (template === null) return null;
    return params ? interpolate(template, params) : template;
  }

  /**
   * Vérifie qu'une clé est définie dans au moins un catalogue
   * (locale demandée ou `fr`).
   *
   * Utile aux tests et aux health-checks de démarrage : vérifier au boot
   * que toutes les clés critiques existent évite les surprises en prod.
   *
   * @param key    Clé à vérifier
   * @param locale Locale à vérifier (défaut : toutes les locales chargées)
   * @returns `true` si la clé est trouvée
   */
  hasKey(key: string, locale?: string): boolean {
    if (locale !== undefined) {
      return this.lookup(key, locale) !== null;
    }
    for (const catalog of this.catalogs.values()) {
      if (catalog.has(key)) return true;
    }
    return false;
  }

  /**
   * Retourne la liste triée des locales effectivement chargées (catalogue
   * non vide).
   *
   * Utilisé par `/v1/me` et `/v1/reference/locales` pour n'exposer au
   * client que les locales réellement servies — évite qu'un utilisateur
   * choisisse `es` alors que le catalogue est vide.
   */
  getSupportedLocales(): readonly SupportedLocale[] {
    return SUPPORTED_LOCALES.filter(
      (locale) => (this.catalogs.get(locale)?.size ?? 0) > 0,
    );
  }

  /** Retourne la locale de fallback (`fr`). */
  getDefaultLocale(): SupportedLocale {
    return DEFAULT_LOCALE;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche un template avec fallback locale → `fr`. Retourne `null` si
   * absent des deux.
   *
   * @internal
   */
  private lookup(key: string, locale: string): string | null {
    const normalized = this.normalizeLocale(locale);

    const fromRequested = this.catalogs.get(normalized)?.get(key);
    if (fromRequested !== undefined) return fromRequested;

    if (normalized !== DEFAULT_LOCALE) {
      const fromDefault = this.catalogs.get(DEFAULT_LOCALE)?.get(key);
      if (fromDefault !== undefined) return fromDefault;
    }

    return null;
  }

  /**
   * Normalise une locale entrante.
   *
   * - Format invalide (`^[a-z]{2,3}$`) → `DEFAULT_LOCALE` (`fr`)
   * - Format valide mais non supportée (ex. `'de'`) → `DEFAULT_LOCALE`
   *
   * ⚠️ Pas d'exception : `users.locale` est déjà contraint en DB, et un
   * en-tête `Accept-Language` malformé ne doit pas casser l'API. On
   * dégrade proprement vers `fr`.
   *
   * @internal
   */
  private normalizeLocale(locale: string): SupportedLocale {
    if (typeof locale !== 'string' || !LOCALE_FORMAT.test(locale)) {
      return DEFAULT_LOCALE;
    }
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) {
      this.logger.debug(
        `Locale "${locale}" non supportée — fallback ${DEFAULT_LOCALE}`,
      );
      return DEFAULT_LOCALE;
    }
    return locale as SupportedLocale;
  }

  /**
   * Charge un catalogue JSON depuis `dir/{locale}.json` et l'aplatit.
   *
   * En cas d'échec (fichier absent, JSON invalide, racine non-objet),
   * retourne une Map vide et log un WARNING — le service continue avec
   * les autres locales. Si TOUTES échouent, le constructor lève.
   *
   * @internal
   */
  private loadCatalog(dir: string, locale: SupportedLocale): Catalog {
    const file = join(dir, `${locale}.json`);
    try {
      const raw = readFileSync(file, 'utf-8');
      const parsed = JSON.parse(raw) as unknown;
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        Array.isArray(parsed)
      ) {
        throw new Error('la racine du JSON doit être un objet');
      }
      const flat = flatten(parsed as Record<string, unknown>);
      this.logger.debug(
        `Catalogue ${locale} chargé (${flat.size} clés) — ${file}`,
      );
      return flat;
    } catch (err) {
      this.logger.warn(
        `Catalogue ${locale} ignoré (${file}) : ${(err as Error).message}`,
      );
      return new Map();
    }
  }

  /**
   * Résout le répertoire des catalogues, en 3 tentatives dans l'ordre :
   *
   *   1. `configuredDir` (lu depuis `config.get('i18n.messagesDir')`,
   *      lui-même issu de `API_MESSAGES_DIR` validé par Zod).
   *   2. `join(process.cwd(), 'messages')` — cas nominal : `pnpm dev`
   *      ou `node dist/main.js` depuis `apps/api/`.
   *   3. `join(__dirname, '../../../messages')` — fallback si la
   *      compilation préserve la structure `dist/common/i18n/…`.
   *
   * Lève si aucun ne fonctionne, avec la liste des chemins essayés.
   *
   * @internal
   * @param configuredDir Valeur de `i18n.messagesDir` (peut être `undefined`)
   */
  private resolveMessagesDir(configuredDir: string | undefined): string {
    const candidates: string[] = [];
    if (configuredDir !== undefined && configuredDir.trim().length > 0) {
      candidates.push(configuredDir);
    }
    candidates.push(join(process.cwd(), 'messages'));
    candidates.push(join(__dirname, '..', '..', '..', 'messages'));

    for (const dir of candidates) {
      if (existsSync(dir)) return dir;
    }

    throw new Error(
      `[i18n] Répertoire des catalogues introuvable. Chemins essayés :\n` +
        candidates.map((d) => `  - ${d}`).join('\n') +
        `\nDéfinir API_MESSAGES_DIR dans apps/api/.env.`,
    );
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS (fonctions pures, hors classe — testables isolément)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Aplatit un objet JSON imbriqué en `Map<dot.key, valeur-string>`.
 *
 * Seules les **valeurs string** sont conservées ; les nombres et booléens
 * sont ignorés (les catalogues ne contiennent que du texte). Les tableaux
 * sont ignorés aussi (pas de pluralisation ICU dans ce service).
 *
 * @param obj    Objet JSON (déjà parsé)
 * @param prefix Préfixe de clé (usage interne pour la récursion)
 * @returns Map aplatie
 *
 * @example
 * ```ts
 * flatten({
 *   errors: { auth: { invalid_credentials: 'Email ou mot de passe incorrect' } },
 *   'common.appName': 'GUC',
 * });
 * // Map {
 * //   'errors.auth.invalid_credentials' => 'Email ou mot de passe incorrect',
 * //   'common.appName' => 'GUC',
 * // }
 * ```
 */
function flatten(
  obj: Record<string, unknown>,
  prefix = '',
): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix.length > 0 ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out.set(fullKey, value);
    } else if (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value)
    ) {
      for (const [subKey, subValue] of flatten(
        value as Record<string, unknown>,
        fullKey,
      )) {
        out.set(subKey, subValue);
      }
    }
    // Nombres, booléens, tableaux, null → ignorés silencieusement.
    // Un catalogue ne doit contenir que des chaînes : si un dev met un
    // nombre par erreur, on préfère ne pas le charger plutôt que de
    // convertir implicitement.
  }
  return out;
}

/**
 * Remplace les placeholders `{name}` d'un template par les valeurs de
 * `params`.
 *
 * ⚠️ **Remplacement par fonction**, jamais par chaîne : `String.replace`
 * interprète `$&`, `$1`, `$'`, `` $` `` dans la chaîne de remplacement,
 * ce qui corromprait le message si un paramètre contenait ces séquences
 * (ex. un nom légal `"A & B SARL"` → pas de souci, mais `"$& Inc."` oui).
 *
 * Placeholders non fournis : laissés **intacts** (`{foo}` reste `{foo}`),
 * pour permettre le débogage visuel et ne pas masquer une erreur de
 * l'appelant.
 *
 * @param template Template avec `{placeholders}`
 * @param params   Valeurs de substitution
 * @returns Template interpolé
 *
 * @example
 * ```ts
 * interpolate('Facture {number} — {amount}', {
 *   number: 'FAC-2026-001',
 *   amount: '150 000 FCFA',
 * });
 * // => 'Facture FAC-2026-001 — 150 000 FCFA'
 *
 * interpolate('Total : {total}', {});           // => 'Total : {total}'
 * interpolate('Prix : {p}', { p: '$& TTC' });    // => 'Prix : $& TTC'
 * ```
 */
function interpolate(template: string, params: TranslationParams): string {
  return template.replace(PLACEHOLDER, (match, name: string) => {
    const value = params[name];
    return value !== undefined ? String(value) : match;
  });
}
