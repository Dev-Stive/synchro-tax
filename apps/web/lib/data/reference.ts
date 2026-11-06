/**
 * Rôle : **Fetch + cache module-level** des données de référence
 * externes (pays, devises) utilisées par les composants form
 * (`phone-input`, `money-input`). Une seule requête par session
 * navigateur — pas de duplication réseau, pas de liste hardcodée.
 *
 * ⚠️ **Source de vérité** — le jeu de données public
 *    [`mledoze/countries`](https://github.com/mledoze/countries), dérivé
 *    de REST Countries. Il conserve les champs de pays, indicatifs et
 *    devises attendus ci-dessous, sans clé ni donnée locale hardcodée.
 *    Le navigateur passe par `/api/reference/countries`, un rewrite
 *    Next.js same-origin, pour éviter les redirects sans CORS de
 *    `restcountries.com`. Ce n'est pas un endpoint du backend GUC.
 *
 * ⚠️ **Cache module-level (Promesse)** — le premier appel déclenche
 *    la requête, les appels suivants retournent la MÊME promesse.
 *    En cas d'échec, le cache est réinitialisé à `null` pour permettre
 *    un retry au prochain appel. Pas de TTL explicite : les données
 *    pays/devises sont quasi-statiques (mise à jour REST Countries
 *    trimestrielle maximum).
 *
 * ⚠️ **SSR-safe** — utilisable en Server Component et Client Component.
 *    Le client utilise le rewrite same-origin; côté serveur, le fetch
 *    va directement à la source publique. Pas d'accès à `window` ou
 *    `document` hors du garde `typeof window`.
 *
 * ⚠️ **`AbortSignal` non supporté** — le cache partagé rend l'abort
 *    impossible (une requête annulée casserait les autres consommateurs).
 *    Le timeout est de 10 s (`AbortSignal.timeout`) — au-delà, on
 *    rejette et le cache est réinitialisé.
 *
 * Dépend de :
 *   - `fetch` natif (Web API, disponible Node 18+ et navigateur)
 *
 * Utilisé par :
 *   - `components/form/phone-input.tsx` (`fetchCountries`)
 *   - `components/form/money-input.tsx` (`fetchCurrencies`)
 *
 * Migrations d'origine : aucune (utilitaire pur).
 */

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Pays — projection minimale de REST Countries.
 */
export interface Country {
  /** Code ISO 3166-1 alpha-2 (ex. `CM`, `FR`). */
  iso2: string;
  /** Nom commun (ex. `Cameroon`). */
  name: string;
  /** Drapeau emoji (ex. `🇨🇲`). */
  flag: string;
  /** Indicatif téléphonique international (ex. `+237`, `+33`). */
  dialCode: string;
}

/**
 * Devise — extraite des `currencies` de REST Countries (dédupliquée
 * par code ISO 4217).
 */
export interface Currency {
  /** Code ISO 4217 (ex. `XAF`, `EUR`, `USD`). */
  code: string;
  /** Nom complet (ex. `Central African CFA franc`). */
  name: string;
  /** Symbole affiché (ex. `FCFA`, `€`, `$`). Fallback `code` si absent. */
  symbol: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Endpoint same-origin de la source publique — le rewrite externe est
 * défini dans `next.config.ts` (il ne passe pas par l'API backend GUC).
 */
const REFERENCE_COUNTRIES_URL = '/api/reference/countries';
const REFERENCE_COUNTRIES_SERVER_URL =
  'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';

/**
 * Timeout de la requête (10 s) — au-delà, on rejette et le cache est
 * réinitialisé pour permettre un retry.
 */
const FETCH_TIMEOUT_MS = 10_000;

// ════════════════════════════════════════════════════════════════════════════
// TYPES INTERNES (shape brute REST Countries)
// ════════════════════════════════════════════════════════════════════════════

interface RestCountryRaw {
  name: { common: string };
  cca2: string;
  flag: string;
  idd: { root?: string; suffixes?: string[] };
  currencies?: Record<string, { name: string; symbol?: string }>;
}

// ════════════════════════════════════════════════════════════════════════════
// CACHE MODULE-LEVEL
// ════════════════════════════════════════════════════════════════════════════

/** Promesse partagée — `null` tant que le fetch n'a pas été déclenché. */
let countriesPromise: Promise<{ countries: Country[]; currencies: Currency[] }> | null = null;

// ════════════════════════════════════════════════════════════════════════════
// FETCH INTERNE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Fetch REST Countries et normalise pays + devises.
 *
 * ⚠️ **Extraction devises** — déduplication par code ISO 4217. Un même
 *    code (ex. `EUR`) peut apparaître pour 20+ pays — on ne garde
 *    qu'une entrée.
 *
 * ⚠️ **`idd` (indicatif)** — REST Countries expose `root` (`+2`) +
 *    `suffixes` (`['37']`) → concaténation `+237`. Les pays sans
 *    indicatif (`Antarctica`, `Vatican`) sont filtrés.
 *
 * ⚠️ **Tri alphabétique** — les pays sont triés par nom (recherche UX
 *    plus rapide dans le Popover). Les devises par code.
 */
async function loadReferenceData(): Promise<{
  countries: Country[];
  currencies: Currency[];
}> {
  const url =
    typeof window === 'undefined' ? REFERENCE_COUNTRIES_SERVER_URL : REFERENCE_COUNTRIES_URL;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`REST Countries HTTP ${res.status}`);
  }

  const raw = (await res.json()) as RestCountryRaw[];

  const countries: Country[] = [];
  const currenciesMap = new Map<string, Currency>();

  for (const c of raw) {
    // ── Pays (filtre ceux sans indicatif — Antarctica, Vatican…) ──
    const dialCode =
      c.idd?.root && c.idd.suffixes?.[0] ? `${c.idd.root}${c.idd.suffixes[0]}` : null;
    if (dialCode) {
      countries.push({
        iso2: c.cca2,
        name: c.name.common,
        flag: c.flag,
        dialCode,
      });
    }

    // ── Devises (dédup par code ISO 4217) ──
    if (c.currencies) {
      for (const [code, currency] of Object.entries(c.currencies)) {
        if (!currenciesMap.has(code)) {
          currenciesMap.set(code, {
            code,
            name: currency.name,
            symbol: currency.symbol ?? code,
          });
        }
      }
    }
  }

  countries.sort((a, b) => a.name.localeCompare(b.name));
  const currencies = [...currenciesMap.values()].sort((a, b) => a.code.localeCompare(b.code));

  return { countries, currencies };
}

// ════════════════════════════════════════════════════════════════════════════
// API PUBLIQUE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Retourne `{ countries, currencies }` — cache partagé.
 *
 * ⚠️ **Idempotent** — appels successifs = même promesse. En cas
 *    d'échec, le cache est réinitialisé pour retry au prochain appel.
 *
 * @example
 *   ```ts
 *   const { countries } = await loadReferenceData();
 *   ```
 */
export function getReferenceData(): Promise<{
  countries: Country[];
  currencies: Currency[];
}> {
  if (!countriesPromise) {
    countriesPromise = loadReferenceData().catch((err) => {
      countriesPromise = null; // reset pour retry
      throw err;
    });
  }
  return countriesPromise;
}

/** Raccourci — pays uniquement. */
export async function fetchCountries(): Promise<Country[]> {
  return (await getReferenceData()).countries;
}

/** Raccourci — devises uniquement. */
export async function fetchCurrencies(): Promise<Currency[]> {
  return (await getReferenceData()).currencies;
}
