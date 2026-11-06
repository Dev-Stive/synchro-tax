/**
 * Rôle : Hook `useMutation` pour **`POST /v1/auth/verify`** —
 * valide le code OTP reçu par email ou SMS après inscription
 * (`use-register` → `/verify?email=...&org=...`). Active le
 * compte backend (`pending_verification` → `active`).
 *
 * **Flow complet (3 étapes)** :
 *
 *   1. `POST /v1/auth/register` (`use-register`) → user en
 *      `pending_verification`, OTP envoyé, redirect
 *      `/verify?email=...&org=...`.
 *   2. **`POST /v1/auth/verify`** (CE HOOK) → code validé,
 *      compte activé, redirect `/login?email=...&org=...`.
 *   3. `POST /api/auth/login` (`use-login`) → cookie + session.
 *
 * **2 branches gérées** :
 *
 *   1. **Succès (200)** :
 *        - compte passé de `pending_verification` à `active`
 *          (`alreadyActive: true` si déjà actif — idempotent) ;
 *        - **PAS de session créée**, **PAS de cookie posé** — le user
 *          doit se LOGGUER après (contrairement à MFA challenge qui
 *          crée la session) ;
 *        - redirect vers `/login?email=...&org=...` (ou
 *          `?phone=...`) — la page login pré-remplit l'email/téléphone
 *          et l'utilisateur tape son mot de passe.
 *
 *   2. **Erreur (400 `auth.challenge_*`)** :
 *        - `options.onError?.(err)` — le composant appelant affiche
 *          un toast / erreur inline ;
 *        - **PAS de redirect** — l'utilisateur reste sur
 *          `/verify` pour réessayer (le code est peut-être
 *          une simple faute de frappe).
 *
 * ⚠️ **AUCUNE session, AUCUN cookie, AUCUN state client** —
 *    contrairement à `use-login` / `use-mfa-challenge`, cette mutation
 *    ne touche PAS à `setSession`, `setQueryData` ni au cache TanStack
 *    Query :
 *      - pas de session créée (l'endpoint backend ne fait que passer
 *        `status: active`) ;
 *      - pas de cookie posé (le user n'est PAS authentifié tant qu'il
 *        n'a pas tapé son mot de passe sur `/login`) ;
 *      - pas d'invalidation cache (rien de caché à invalider).
 *    Le user EST authentifié seulement après `login` (étape 3).
 *
 * ⚠️ **Anti-énumération backend** — le backend renvoie la MÊME erreur
 *    `auth.challenge_invalid` qu'un email/téléphone inconnu soit
 *    fourni OU qu'un code soit faux. Ne PAS suggérer au frontend de
 *    différencier ces cas — le message générique est volontaire.
 *
 * ⚠️ **Compteurs backend** :
 *      - `max_attempts = 5` par challenge (colonne `verification_challenges`)
 *        → 400 `auth.challenge_attempts_exceeded` ;
 *      - TTL 15 min par challenge → 400 `auth.challenge_expired` ;
 *      - `purpose` mismatch → 400 `auth.challenge_wrong_purpose`
 *        (ex. essayer un code `password_reset` sur `signup`).
 *    Ces erreurs sont DEFINITIVES — l'utilisateur doit redemander un
 *    nouveau code (`/register` pour `signup`, ou attendre).
 *
 * ⚠️ **`orgSlug` préservé pour la redirection finale** — si
 *    l'inscription était org-scoped (`/register/<slug>`), le slug est
 *    passé à `/verify?org=<slug>` puis à
 *    `/login?org=<slug>`. La page login l'utilisera pour rediriger
 *    vers `/login/<slug>` (login org-scoped) — préservant le contexte
 *    jusqu'à la session finale.
 *
 * ⚠️ **`alreadyActive: true` — idempotence** — si l'utilisateur clique
 *    2× sur "Vérifier" (double-submit, retry réseau), le 2ᵉ appel
 *    revalide le code (qui est déjà consommé !) → en pratique, le
 *    backend répondra `alreadyActive: true` si le compte était déjà
 *    actif. Cas normal, pas une erreur. `useMutation` de TanStack Query
 *    désactive automatiquement `mutate()` pendant `isPending` — la
 *    double-soumission est déjà évitée par le bouton `disabled`.
 *
 * ⚠️ **Email ET téléphone peuvent coexister** — l'utilisateur a pu
 *    fournir les 2 à l'inscription. Le formulaire `/verify`
 *    affiche les 2 options (vérifier l'un OU l'autre active le compte).
 *    Le hook passe le contact que l'utilisateur a choisi de vérifier
 *    (XOR, un seul champ dans `variables`).
 *
 * ⚠️ **Pas de catch sur `NEXT_REDIRECT`** — hook client-side
 *    (`'use client'`), `useRouter().push()`, pas `redirect()`.
 *
 * ⚠️ **Redirect vers `/login`, PAS `/`** — l'utilisateur n'est PAS
 *    authentifié après verify (aucun cookie posé par le backend).
 *    Rediriger vers `/` afficherait un dashboard vide/401 → l'UX
 *    serait "l'utilisateur se croit connecté mais ne l'est pas".
 *
 * Dépend de :
 *   - `@tanstack/react-query` (`useMutation`)
 *   - `next/navigation` (`useRouter`)
 *   - `@workspace/contracts` (`VerifyContactRequest`,
 *     `VerifyContactResponse`)
 *   - `@/features/auth/api/api` (`authApi.verifyContact`)
 *   - `@/lib/api/errors` (`getErrorMessage`, `toApiError`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/verify/page.tsx` (page verify —
 *     lit `?email` / `?phone` / `?org` via `useSearchParams()`)
 *   - `features/auth/flows/verify-flow.tsx` (orchestrateur UI)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges, contact_channel)
 *   - `0024_organization_marketplace` (org context via `orgSlug`)
 */

'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import type {
  VerifyContactRequest,
  VerifyContactResponse,
  VerifyContactResendResponse,
} from '@workspace/contracts';

import { authApi } from '@/features/auth/api/api';
import { getErrorMessage, toApiError } from '@/lib/api/errors';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variables de la mutation — body verify-contact + `orgSlug` optionnel.
 *
 * ⚠️ **XOR `email` / `phoneE164`** — le backend (`VerifyContactSchema`,
 *    Zod `refine`) rejette 400 si les DEUX ou AUCUN ne sont fournis.
 *    Le caller doit passer exactement un des deux, correspondant au
 *    contact que l'utilisateur a choisi de vérifier.
 *
 * ⚠️ **`orgSlug` optionnel** — préservé pour la redirection finale
 *    `/login?org=<slug>` si l'inscription était org-scoped. Sans lui,
 *    l'utilisateur serait redirigé vers `/login` générique (perte du
 *    contexte org entre register et login).
 */
export interface VerifyContactVariables extends VerifyContactRequest {
  /** Slug d'organisation — préservé pour `/login?org=<slug>`. */
  orgSlug?: string;
}

/**
 * Callbacks optionnels passés par le composant appelant.
 */
export interface UseVerifyContactOptions {
  /** Appelé sur succès, AVANT la redirection vers `/login`. */
  onSuccess?: (data: VerifyContactResponse) => void;
  /** Appelé sur erreur, AVANT que le composant n'affiche un toast. */
  onError?: (error: unknown) => void;
}

/**
 * Variables de la mutation `useVerifyContactResend`.
 *
 * ⚠️ **XOR `email` / `phoneE164`** — le backend rejette 400 si les
 *    DEUX ou AUCUN ne sont fournis (Zod `refine`). Le caller doit
 *    passer exactement un des deux.
 *
 * ⚠️ **Même shape que `VerifyContactVariables` sans `code`** — la
 *    différence est sémantique : `VerifyContactVariables` valide un
 *    code OTP ; `VerifyContactResendVariables` redemande un nouveau
 *    code. On garde un type distinct pour ne PAS confondre les deux
 *    dans les call-sites.
 */
export interface VerifyContactResendVariables {
  /** Email ciblé (exactement un de email/phoneE164). */
  email?: string;
  /** Téléphone E.164 ciblé (exactement un de email/phoneE164). */
  phoneE164?: string;
}

/**
 * Callbacks optionnels passés par le composant appelant.
 */
export interface UseVerifyContactResendOptions {
  /**
   * Appelé sur succès — `{ ok: true, resendAvailableAt }`. Le caller
   * DOIT mettre à jour son state local (`resendAvailableAt` +
   * `expiresAt` si le backend le renvoie) pour piloter le cooldown
   * du bouton Renvoyer et le timer.
   *
   * ⚠️ **Aucun redirect** — le hook ne navigue PAS. L'utilisateur
   *    reste sur `/verify` avec le form pré-rempli, le
   *    nouveau code arrive par email/SMS.
   */
  onSuccess?: (data: VerifyContactResendResponse) => void;
  /**
   * Appelé sur erreur (400 `auth.resend_too_early`, 404
   * `auth.no_active_challenge`, 5xx).
   */
  onError?: (error: unknown) => void;
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de vérification de contact (email ou téléphone) — active le
 * compte puis redirige vers `/login`.
 *
 * @param options - `{ onSuccess?, onError? }`. Optionnel.
 * @returns `useMutation<VerifyContactResponse, Error, VerifyContactVariables>`.
 *
 * @example Vérification par email (pré-rempli depuis `?email=`)
 *   ```tsx
 *   'use client';
 *   function VerifyContactForm() {
 *     const searchParams = useSearchParams();
 *     const email = searchParams.get('email') ?? '';
 *     const org = searchParams.get('org') ?? undefined;
 *
 *     const [code, setCode] = useState('');
 *     const [error, setError] = useState<string | null>(null);
 *     const verify = useVerifyContact({
 *       onError: (err) => setError(toApiError(err).problem.detail ?? 'Code invalide'),
 *     });
 *
 *     return (
 *       <form onSubmit={(e) => {
 *         e.preventDefault();
 *         setError(null);
 *         verify.mutate({ email, code, orgSlug: org });
 *       }}>
 *         <p>Code envoyé à {email}</p>
 *         <input
 *           value={code}
 *           onChange={(e) => setCode(e.target.value)}
 *           inputMode="numeric"
 *           maxLength={6}
 *           placeholder="123456"
 *         />
 *         {error && <p className="text-red-500">{error}</p>}
 *         <button disabled={verify.isPending}>
 *           {verify.isPending ? 'Vérification…' : 'Vérifier'}
 *         </button>
 *       </form>
 *     );
 *   }
 *   ```
 *
 * @example Vérification par téléphone (org-scoped)
 *   ```tsx
 *   verify.mutate({
 *     phoneE164: '+237655000000',
 *     code: '482913',
 *     orgSlug: 'acme-cm',
 *   });
 *   // → POST /v1/auth/verify
 *   // → redirect: /login?phone=%2B237655000000&org=acme-cm
 *   ```
 *
 * @example Feedback contextuel sur succès
 *   ```tsx
 *   const verify = useVerifyContact({
 *     onSuccess: (data) => {
 *       if (data.alreadyActive) {
 *         toast.info('Ce compte était déjà vérifié. Connectez-vous.');
 *       } else {
 *         toast.success('Compte activé ! Connectez-vous.');
 *       }
 *     },
 *   });
 *   ```
 */
export function useVerifyContact(options: UseVerifyContactOptions = {}) {
  const router = useRouter();

  return useMutation<VerifyContactResponse, Error, VerifyContactVariables>({
    // ══════════════════════════════════════════════════════════════════════
    // MUTATION FN — appel direct backend via la façade API
    // ══════════════════════════════════════════════════════════════════════

    mutationFn: async ({ orgSlug: _orgSlug, ...body }) => {
      // ⚠️ **`_orgSlug` destructuring** — on isole `orgSlug` pour ne PAS
      //    le transmettre au backend (il n'est PAS dans le schéma
      //    `VerifyContactSchema` — Zod `.strict()` → 400 si champ
      //    inconnu). Le underscore préfixe indique volontairement
      //    "extrait mais pas utilisé dans cette fonction" (règle
      //    ESLint `no-unused-vars` avec `argsIgnorePattern: '^_'`).
      //
      // ⚠️ **`authApi.verifyContact` au lieu de `http.post` direct** —
      //    centralise le path dans `api.ts`. Un renommage de route
      //    ne touche QUE `routes.ts` + `api.ts`.
      return authApi.verifyContact(body);
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON SUCCESS — redirect `/login?email=...&org=...` (PAS `/`)
    // ══════════════════════════════════════════════════════════════════════

    onSuccess: (data, variables) => {
      options.onSuccess?.(data);

      // ── 1. Construire les query params pour `/login` ────────────────
      //
      // ⚠️ **`URLSearchParams`** — encode automatiquement `@`, `.`,
      //    `+` (téléphone), `=`... Un email `a+b@example.cm` casse
      //    une concaténation naïve. `URLSearchParams` est safe.
      //
      // ⚠️ **`data.channel` — source de vérité du canal vérifié** —
      //    le backend renvoie `channel: 'email' | 'phone'` (`VerifyContactResponse`).
      //    On l'utilise pour savoir QUEL contact pré-remplir sur
      //    `/login`. Une seule des 2 clés sera posée (XOR), cohérent
      //    avec le formulaire login qui accepte `email` XOR `phoneE164`.
      const params = new URLSearchParams();
      if (data.channel === 'email' && variables.email) {
        params.set('email', variables.email);
      } else if (data.channel === 'phone' && variables.phoneE164) {
        params.set('phone', variables.phoneE164);
      }

      // ⚠️ **`orgSlug` préservé** — si l'inscription était org-scoped,
      //    on garde le slug pour que la page login redirige vers
      //    `/login/<slug>` (login org-scoped) après soumission. Sans
      //    ça, l'utilisateur perdrait le contexte org entre register
      //    et login → mauvaise session (`organization_id = null`).
      if (variables.orgSlug) {
        params.set('org', variables.orgSlug);
      }

      // ── 2. Redirect vers `/login` (PAS `/`) ─────────────────────────
      //
      // ⚠️ **`/login` — destination unique** — le compte est ACTIVÉ
      //    mais l'utilisateur n'est PAS authentifié (aucun cookie
      //    posé par le backend). Rediriger vers `/` afficherait un
      //    dashboard vide/401 → l'utilisateur se croirait connecté.
      //
      // ⚠️ **Query params** — la page login lira `?email=` /
      //    `?phone=` / `?org=` via `useSearchParams()` pour pré-remplir
      //    et router vers `/login/<slug>` si org-scoped.
      //
      // ⚠️ **Fallback sans query** — si le backend a renvoyé un
      //    `channel` sans contact correspondant (bug — impossible
      //    par Zod `refine`), on navigue vers `/login` sans params
      //    (formulaire vide). Défense en profondeur.
      const qs = params.toString();
      router.push(qs ? `/login?${qs}` : '/login');

      // ⚠️ **PAS de `router.refresh()`** — la page login est un
      //    NOUVEAU render RSC (pas un refresh d'une page existante).
      //    Aucun cache serveur à invalider (pas de session posée).
      //
      // ⚠️ **PAS de `queryClient.invalidateQueries()`** — rien de
      //    caché côté client (pas de `useQuery` sur le user avant
      //    d'être authentifié). Le cache est vide pour ce user.
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON ERROR — toast (pas de redirect, retry possible)
    // ══════════════════════════════════════════════════════════════════════

    onError: (raw) => {
      const err = toApiError(raw);

      // ⚠️ **Pas de redirect** — l'utilisateur reste sur
      //    `/verify` avec le formulaire pré-rempli. Une simple
      //    faute de frappe sur le code ne doit PAS forcer un retour
      //    à `/register`.
      //
      // ⚠️ **Cas notables** (tous relayés tel quel par le composant) :
      //    - 400 `auth.challenge_invalid` → « Code invalide » (retry
      //      possible tant que < 5 essais) ;
      //    - 400 `auth.challenge_expired` → « Code expiré, demandez-en
      //      un nouveau » (redirect `/register` géré par le composant
      //      via un bouton "Renvoyer un code") ;
      //    - 400 `auth.challenge_attempts_exceeded` → « Trop d'essais,
      //      demandez un nouveau code » (idem) ;
      //    - 400 `auth.challenge_wrong_purpose` → bug backend (mauvais
      //      purpose) — log + toast générique ;
      //    - 404 / 5xx → « Service indisponible, réessayez ».
      //
      //    Le composant peut narrow sur `err.problem.code` pour
      //    afficher un bouton "Renvoyer un code" conditionnel.
      options.onError?.(err);
      console.warn('[use-verify-contact] erreur:', getErrorMessage(err));
    },
  });
}

// ════════════════════════════════════════════════════════════════════════════
// RESEND — renvoie un nouveau code `signup` (rate-limited)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de renvoi de code OTP `signup` — redemande un nouveau code
 * après inscription, sans refaire tout le flow `/register`.
 *
 * **Différence avec `useVerifyContact`** :
 *   - `useVerifyContact` → valide un CODE, active le compte, redirect `/login`.
 *   - `useVerifyContactResend` → redemande un CODE, reste sur la page,
 *     met à jour le cooldown UI.
 *
 * ⚠️ **Backend à implémenter** — endpoint
 *    `POST /v1/auth/verify/resend` (voir JSDoc
 *    `AUTH_BACKEND.verifyContactResend` dans `api.ts`). En attendant
 *    le backend, l'appel retournera 404/501 — le bouton Renvoyer du
 *    form affichera une erreur claire (`auth.no_active_challenge` /
 *    message générique).
 *
 * ⚠️ **Anti-énumération backend** — l'endpoint retourne 200
 *    `{ ok: true }` MÊME SI aucun challenge actif n'existe (même
 *    philosophie que `/password-reset/request`). Le client NE DOIT
 *    PAS afficher « Code envoyé » — mais « Si un compte existe… ».
 *
 * ⚠️ **Cooldown 60 s** — le backend applique un cooldown entre 2
 *    renvois. Le hook NE gère PAS le timer (c'est le rôle du form via
 *    `useCountdown({ targetIso: resendAvailableAt })`). Le hook met
 *    juste à jour `resendAvailableAt` côté caller.
 *
 * ⚠️ **`expiresAt` optionnel dans la réponse** — si le backend crée
 *    un NOUVEAU challenge, il peut renvoyer une nouvelle `expiresAt`
 *    (TTL 10 min frais). Si absent, le caller recalcule localement
 *    (10 min from now).
 *
 * ⚠️ **Aucun state client à propager** — pas de `setSession`, pas de
 *    `setQueryData`, pas d'invalidation cache. L'utilisateur n'est
 *    PAS authentifié à ce stade.
 *
 * @param options - `{ onSuccess?, onError? }`. Optionnel.
 * @returns `useMutation<VerifyContactResendResponse, Error, VerifyContactResendVariables>`.
 *
 * @example
 *   ```tsx
 *   'use client';
 *   function VerifyContactForm() {
 *     const [error, setError] = useState<string | null>(null);
 *     const [challenge, setChallenge] = useState(() =>
 *       readChallengeSession('verify-contact')
 *     );
 *
 *     const resend = useVerifyContactResend({
 *       onSuccess: (data) => {
 *         if (challenge) {
 *           const next = {
 *             ...challenge,
 *             expiresAt: 'expiresAt' in data ? data.expiresAt : new Date(Date.now() + 600_000).toISOString(),
 *             resendAvailableAt: data.resendAvailableAt,
 *           };
 *           setChallenge(next);
 *           storeChallengeSession(next);
 *         }
 *         setError(null);
 *       },
 *       onError: (err) => setError(getErrorMessage(toApiError(err))),
 *     });
 *
 *     return (
 *       <button
 *         onClick={() => resend.mutate({ email: challenge.contacts.email })}
 *         disabled={resend.isPending}
 *       >
 *         {resend.isPending ? 'Envoi…' : 'Renvoyer le code'}
 *       </button>
 *     );
 *   }
 *   ```
 */
export function useVerifyContactResend(options: UseVerifyContactResendOptions = {}) {
  return useMutation<VerifyContactResendResponse, Error, VerifyContactResendVariables>({
    // ⚠️ **`authApi.verifyContactResend` au lieu de `http.post` direct**
    //    — centralise le path dans `api.ts`.
    mutationFn: (body) => authApi.verifyContactResend(body),

    onSuccess: (data) => {
      // ⚠️ **Pas de redirect** — l'utilisateur reste sur
      //    `/verify` avec le form pré-rempli. Le nouveau code
      //    arrive par email/SMS.
      options.onSuccess?.(data);
    },

    onError: (raw) => {
      const err = toApiError(raw);

      // ⚠️ **Pas de redirect** — l'utilisateur reste sur la page de
      //    vérification. Cas notables (relayés au composant) :
      //      - 400 `auth.resend_too_early` → « Patientez avant de
      //        renvoyer » (le cooldown backend n'est pas encore
      //        écoulé — normalement impossible côté UI puisque le
      //        bouton est disabled jusqu'à `resendAvailableAt`) ;
      //      - 404 `auth.no_active_challenge` → « Aucun challenge
      //        actif, recommencez l'inscription » (le form propose
      //        déjà un lien vers `/register`) ;
      //      - 5xx → « Service indisponible ».
      options.onError?.(err);
      console.warn('[use-verify-contact/resend] erreur:', getErrorMessage(err));
    },
  });
}
