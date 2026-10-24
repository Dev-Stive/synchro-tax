/**
 * Rôle : Validation Zod exhaustive des variables d'environnement publiques
 * du frontend Next.js. Échoue au build si une valeur est absente ou invalide.
 *
 * Dépend de : apps/web/.env.example
 *
 * À respecter :
 *   - NEXT_PUBLIC_API_URL requis (URL http/https).
 *   - NEXT_PUBLIC_APP_URL requis (URL http/https, liens absolus).
 *   - NEXT_PUBLIC_SUPABASE_URL requis (URL https).
 *   - NEXT_PUBLIC_SUPABASE_ANON_KEY requis (clé anon, pas service_role).
 *   - NEXT_PUBLIC_SENTRY_DSN optionnel (URL https si fourni).
 *   - Toute nouvelle variable publique DOIT être ajoutée ici.
 */

import { z } from 'zod';

/**
 * Schéma Zod des variables publiques (NEXT_PUBLIC_*).
 *
 * ⚠️ Ces valeurs sont embarquées dans le bundle client.
 * Ne JAMAIS y mettre de secret (service_role, tokens privés, etc.).
 */
const EnvSchema = z.object({
  /**
   * URL de l'API NestJS.
   * Utilisée pour tous les appels fetch côté navigateur et serveur.
   */
  NEXT_PUBLIC_API_URL: z
    .url({ message: 'NEXT_PUBLIC_API_URL doit être une URL valide' })
    .refine((url) => url.startsWith('http://') || url.startsWith('https://'), {
      message: 'NEXT_PUBLIC_API_URL doit utiliser HTTP(S)',
    }),

  /**
   * URL publique de l'application.
   * Utilisée pour les liens absolus (SEO, Open Graph, redirections).
   */
  NEXT_PUBLIC_APP_URL: z
    .url({ message: 'NEXT_PUBLIC_APP_URL doit être une URL valide' })
    .refine((url) => url.startsWith('http://') || url.startsWith('https://'), {
      message: 'NEXT_PUBLIC_APP_URL doit utiliser HTTP(S)',
    }),

  /**
   * URL du projet Supabase.
   * DOIT utiliser HTTPS (les appels client-side sont chiffrés).
   */
  NEXT_PUBLIC_SUPABASE_URL: z
    .url({ message: 'NEXT_PUBLIC_SUPABASE_URL doit être une URL valide' })
    .refine((url) => url.startsWith('https://'), {
      message: 'NEXT_PUBLIC_SUPABASE_URL doit utiliser HTTPS',
    }),

  /**
   * Clé anon Supabase (publique, protégée par RLS).
   * ⚠️ Ne JAMAIS utiliser la clé service_role ici.
   */
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, { message: 'NEXT_PUBLIC_SUPABASE_ANON_KEY est requis' }),

  /**
   * DSN Sentry (optionnel).
   * Si fourni, DOIT être une URL HTTPS.
   */
  NEXT_PUBLIC_SENTRY_DSN: z
    .url({ message: 'NEXT_PUBLIC_SENTRY_DSN doit être une URL valide' })
    .refine((url) => url.startsWith('https://'), {
      message: 'NEXT_PUBLIC_SENTRY_DSN doit utiliser HTTPS',
    })
    .optional(),
});

/** Type inféré du schéma — utilisé dans toute l'application web. */
export type Env = z.infer<typeof EnvSchema>;

/**
 * Variables d'environnement publiques validées.
 *
 * ⚠️ L'import de ce module déclenche la validation.
 * Une valeur invalide fait échouer le build (fail-fast).
 *
 * @throws {ZodError} si une variable est absente ou invalide.
 */
export const env: Env = EnvSchema.parse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
});
