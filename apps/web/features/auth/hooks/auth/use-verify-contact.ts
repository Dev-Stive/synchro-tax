/**
 * Rôle : Hook `useMutation` pour **`POST /v1/auth/verify-contact`** —
 * valide le code OTP reçu par email ou SMS après inscription
 * (`use-register` → `/verify-contact?email=...&org=...`). Active le
 * compte backend (`pending_verification` → `active`).
 *
 * **Flow complet (3 étapes)** :
 *
 *   1. `POST /v1/auth/register` (`use-register`) → user en
 *      `pending_verification`, OTP envoyé, redirect
 *      `/verify-contact?email=...&org=...`.
 *   2. **`POST /v1/auth/verify-contact`** (CE HOOK) → code validé,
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
 *          `/verify-contact` pour réessayer (le code est peut-être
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
 *    passé à `/verify-contact?org=<slug>` puis à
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
 *    fournir les 2 à l'inscription. Le formulaire `/verify-contact`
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
 *   - `app/[locale]/(auth)/verify-contact/page.tsx` (page verify —
 *     lit `?email` / `?phone` / `?org` via `useSearchParams()`)
 *   - `features/auth/flows/verify-contact-flow.tsx` (orchestrateur UI)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges, contact_channel)
 *   - `0024_organization_marketplace` (org context via `orgSlug`)
 */

'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import type { VerifyContactRequest, VerifyContactResponse } from '@workspace/contracts';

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
 *   // → POST /v1/auth/verify-contact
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
      //    `/verify-contact` avec le formulaire pré-rempli. Une simple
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
