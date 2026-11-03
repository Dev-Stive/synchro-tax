/**
 * Rôle : **2 hooks** `useMutation` pour le flow **password-reset** —
 * demande de reset (`POST /v1/auth/password-reset/request`) et
 * confirmation (`POST /v1/auth/password-reset/confirm`). Aucune
 * session, aucun cookie manipulé (les 2 endpoints backend révoquent
 * les sessions existantes côté serveur, sans en créer une nouvelle).
 *
 * **Flow complet (2 étapes)** :
 *
 *   1. `/forgot-password` → `usePasswordResetRequest().mutate({ email })`
 *      → backend envoie un code OTP (SI le compte existe — anti-énum).
 *   2. `/reset-password?email=...` → `usePasswordResetConfirm().mutate({
 *      email, code, newPassword })` → backend vérifie le code, applique
 *      la politique de mot de passe, RÉVOQUE toutes les sessions de
 *      l'utilisateur (compromission potentielle), redirect
 *      `/login?reset=1`.
 *
 * ⚠️ **2 hooks séparés, PAS 1 hook à 2 fonctions** — les 2 mutations
 *    ont des SHAPES différentes (body, response, effet) et des
 *    callbacks différents. Les regrouper dans un seul hook créerait
 *    un objet de retour confus (`{ request, confirm, isPendingRequest,
 *    isPendingConfirm, errorRequest, errorConfirm }`). 2 exports
 *    nommés séparés = API plus claire, meilleure composition React
 *    Query (`useMutation` crée sa propre instance d'état).
 *
 * ⚠️ **`request` — anti-énumération stricte** — le backend retourne
 *    TOUJOURS `200 { ok: true }`, que le compte existe ou non. Ne PAS
 *    afficher « Email envoyé » (sous-entendrait que le compte existe)
 *    → afficher « Si un compte existe pour cet email, vous recevrez
 *    un code sous peu ». Le hook ne fait AUCUNE redirection (reste sur
 *    la page).
 *
 * ⚠️ **`confirm` — révoque TOUTES les sessions** — le backend fait
 *    `UPDATE user_sessions SET revoked_at = now() WHERE user_id = X`
 *    (Toutes, pas seulement la courante — l'utilisateur n'est PAS
 *    authentifié sur cette page, mais d'autres appareils peuvent
 *    l'être). Le user DOIT re-login partout.
 *
 * ⚠️ **Aucune session, aucun cookie, aucun state client** —
 *    contrairement à `use-login` / `use-mfa-challenge` :
 *      - `request` — pas de session créée (juste un code envoyé) ;
 *      - `confirm` — toutes les sessions révoquées MAIS pas de
 *        nouvelle session (le user doit re-login).
 *    Ni `setSession`, ni `setQueryData`, ni `invalidateQueries` — rien
 *    à propager côté client (état `AuthProvider` reste `null`).
 *
 * ⚠️ **`confirm` — redirect `/login?reset=1`** — après un reset
 *    réussi, TOUTES les sessions sont mortes. Redirect vers `/login`
 *    avec un flag `?reset=1` que la page lit pour afficher un toast
 *    « Mot de passe mis à jour. Reconnectez-vous. ». Pas de
 *    `router.refresh()` (nouveau render RSC).
 *
 * ⚠️ **2 exports nommés** :
 *      - `usePasswordResetRequest(options?)` → mutation `{ ok: true }`,
 *        anti-énum, pas de redirect ;
 *      - `usePasswordResetConfirm(options?)` → mutation `{ ok: true }`,
 *        redirect `/login?reset=1` sur succès.
 *
 * ⚠️ **`XOR email/phone`** — comme `use-verify-contact`, le backend
 *    rejette 400 si les 2 ou aucun ne sont fournis (Zod `refine`). Le
 *    caller doit choisir UN canal de reset (par défaut : email,
 *    puisque c'est le canal le plus courant pour ce flow).
 *
 * ⚠️ **`password_weak` → composant affiche la politique** — le
 *    backend `PasswordService.validate` fait respecter la politique
 *    (longueur, complexité, dictionnaire). Le hook relaie tel quel —
 *    le composant appelant peut afficher `err.problem.detail` (message
 *    du backend) ou sa propre traduction selon `err.problem.code`.
 *
 * Dépend de :
 *   - `@tanstack/react-query` (`useMutation`)
 *   - `next/navigation` (`useRouter`, `usePasswordResetConfirm` uniquement)
 *   - `@workspace/contracts` (`PasswordResetRequest`,
 *     `PasswordResetRequestResponse`, `PasswordResetConfirmRequest`,
 *     `PasswordResetConfirmResponse`)
 *   - `@/features/auth/api/api` (`authApi.passwordResetRequest`,
 *     `authApi.passwordResetConfirm`)
 *   - `@/lib/api/errors` (`getErrorMessage`, `toApiError`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/forgot-password/page.tsx` (demande)
 *   - `app/[locale]/(auth)/reset-password/page.tsx` (confirmation —
 *     lit `?email=` via `useSearchParams()`)
 *   - `features/auth/flows/password-reset-flow.tsx` (orchestrateur UI)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges, user_sessions)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
 */

'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import type {
  PasswordResetConfirmRequest,
  PasswordResetConfirmResponse,
  PasswordResetRequest,
  PasswordResetRequestResponse,
} from '@workspace/contracts';

import { authApi } from '@/features/auth/api/api';
import { getErrorMessage, toApiError } from '@/lib/api/errors';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Callbacks optionnels pour `usePasswordResetRequest`.
 */
export interface UsePasswordResetRequestOptions {
  /**
   * Appelé sur succès — TOUJOURS 200 (anti-énumération). Ne PAS
   * afficher « Email envoyé » (sous-entendrait que le compte existe)
   * → « Si un compte existe pour cet email, vous recevrez un code ».
   */
  onSuccess?: (data: PasswordResetRequestResponse) => void;
  /** Appelé sur erreur (400, 5xx). */
  onError?: (error: unknown) => void;
}

/**
 * Callbacks optionnels pour `usePasswordResetConfirm`.
 */
export interface UsePasswordResetConfirmOptions {
  /** Appelé sur succès, AVANT la redirection `/login?reset=1`. */
  onSuccess?: (data: PasswordResetConfirmResponse) => void;
  /** Appelé sur erreur (400 `auth.challenge_invalid`, `auth.password_weak`). */
  onError?: (error: unknown) => void;
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK 1 — DEMANDE DE RESET (anti-énumération)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de demande de reset — envoie un code OTP SI le compte existe
 * (anti-énumération backend : toujours 200 `{ ok: true }`).
 *
 * ⚠️ **PAS de redirect** — l'utilisateur reste sur `/forgot-password`
 *    pour voir le message « Si un compte existe… ». Le composant peut
 *    afficher un timer "Renvoyer dans 60s" (rate limiting UX).
 *
 * ⚠️ **PAS de session, PAS de cookie** — juste un code envoyé.
 *
 * @param options - `{ onSuccess?, onError? }`. Optionnel.
 * @returns `useMutation<PasswordResetRequestResponse, Error, PasswordResetRequest>`.
 *
 * @example Formulaire "Mot de passe oublié"
 *   ```tsx
 *   'use client';
 *   function ForgotPasswordForm() {
 *     const [email, setEmail] = useState('');
 *     const [sent, setSent] = useState(false);
 *     const request = usePasswordResetRequest({
 *       onSuccess: () => setSent(true),
 *     });
 *
 *     if (sent) {
 *       return <p>Si un compte existe pour {email}, vous recevrez un code sous peu.</p>;
 *     }
 *
 *     return (
 *       <form onSubmit={(e) => {
 *         e.preventDefault();
 *         request.mutate({ email });
 *       }}>
 *         <input
 *           type="email"
 *           value={email}
 *           onChange={(e) => setEmail(e.target.value)}
 *           placeholder="amina@example.cm"
 *         />
 *         <button disabled={request.isPending}>
 *           {request.isPending ? 'Envoi…' : 'Envoyer le code'}
 *         </button>
 *       </form>
 *     );
 *   }
 *   ```
 *
 * @example Reset par téléphone
 *   ```tsx
 *   request.mutate({ phoneE164: '+237655000000' });
 *   ```
 */
export function usePasswordResetRequest(options: UsePasswordResetRequestOptions = {}) {
  return useMutation<PasswordResetRequestResponse, Error, PasswordResetRequest>({
    // ⚠️ **`authApi.passwordResetRequest` au lieu de `http.post` direct**
    //    — centralise le path dans `api.ts`. Un renommage de route ne
    //    touche QUE `routes.ts` + `api.ts`.
    mutationFn: (body) => authApi.passwordResetRequest(body),

    onSuccess: (data) => {
      // ⚠️ **Pas de redirect, pas de setSession, pas de cache** —
      //    l'utilisateur reste sur la page pour voir le message
      //    anti-énumération. Le code OTP arrive par email/SMS.
      options.onSuccess?.(data);
    },

    onError: (raw) => {
      // ⚠️ **Erreurs rares** — le backend retourne 200 même pour un
      //    email inconnu (anti-énum). Seules erreurs possibles :
      //      - 400 `bff.invalid_json` (BFF, body malformé) ;
      //      - 500 / 502 / 503 (backend down) ;
      //      - 400 `auth.contact_required` (ni email ni phone — Zod
      //        refine backend, impossible si le caller respecte le
      //        type `PasswordResetRequest` qui exige XOR).
      options.onError?.(toApiError(raw));
      console.warn('[use-password-reset/request] erreur:', getErrorMessage(toApiError(raw)));
    },
  });
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK 2 — CONFIRMATION DU RESET (révoque toutes les sessions)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de confirmation de reset — vérifie le code OTP, applique le
 * nouveau mot de passe, RÉVOQUE toutes les sessions backend, redirige
 * vers `/login?reset=1`.
 *
 * ⚠️ **Redirect `/login?reset=1`** — le flag `?reset=1` indique à la
 *    page login d'afficher un toast « Mot de passe mis à jour.
 *    Reconnectez-vous. ». Sans le flag, l'utilisateur ne comprendrait
 *    pas pourquoi il est redirigé.
 *
 * ⚠️ **PAS de `router.refresh()`** — la page login est un NOUVEAU
 *    render RSC. Aucun cache serveur à invalider (le user n'est pas
 *    authentifié — pas de session à reset).
 *
 * ⚠️ **`password_weak` → composant affiche la politique** — le backend
 *    `PasswordService.validate` fait respecter la politique. Le hook
 *    relaie tel quel — le composant peut afficher `err.problem.detail`.
 *
 * @param options - `{ onSuccess?, onError? }`. Optionnel.
 * @returns `useMutation<PasswordResetConfirmResponse, Error, PasswordResetConfirmRequest>`.
 *
 * @example Formulaire "Nouveau mot de passe"
 *   ```tsx
 *   'use client';
 *   function ResetPasswordForm() {
 *     const searchParams = useSearchParams();
 *     const email = searchParams.get('email') ?? '';
 *
 *     const [code, setCode] = useState('');
 *     const [password, setPassword] = useState('');
 *     const [error, setError] = useState<string | null>(null);
 *
 *     const confirm = usePasswordResetConfirm({
 *       onError: (err) => setError(toApiError(err).problem.detail ?? 'Erreur'),
 *     });
 *
 *     return (
 *       <form onSubmit={(e) => {
 *         e.preventDefault();
 *         setError(null);
 *         confirm.mutate({ email, code, newPassword: password });
 *       }}>
 *         <p>Code envoyé à {email}</p>
 *         <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} />
 *         <input
 *           type="password"
 *           value={password}
 *           onChange={(e) => setPassword(e.target.value)}
 *         />
 *         {error && <p className="text-red-500">{error}</p>}
 *         <button disabled={confirm.isPending}>
 *           {confirm.isPending ? 'Mise à jour…' : 'Changer le mot de passe'}
 *         </button>
 *       </form>
 *     );
 *   }
 *   ```
 *
 * @example Reset par téléphone
 *   ```tsx
 *   confirm.mutate({
 *     phoneE164: '+237655000000',
 *     code: '482913',
 *     newPassword: 'CorrectHorse&123',
 *   });
 *   // → POST /v1/auth/password-reset/confirm
 *   // → redirect: /login?reset=1
 *   ```
 */
export function usePasswordResetConfirm(options: UsePasswordResetConfirmOptions = {}) {
  const router = useRouter();

  return useMutation<PasswordResetConfirmResponse, Error, PasswordResetConfirmRequest>({
    // ⚠️ **`authApi.passwordResetConfirm` au lieu de `http.post` direct**
    //    — centralise le path dans `api.ts`. Un renommage de route ne
    //    touche QUE `routes.ts` + `api.ts`.
    mutationFn: (body) => authApi.passwordResetConfirm(body),

    onSuccess: (data) => {
      options.onSuccess?.(data);

      // ── Redirect `/login?reset=1` ─────────────────────────────────
      //
      // ⚠️ **Flag `?reset=1`** — la page login lit ce flag pour
      //    afficher un toast « Mot de passe mis à jour.
      //    Reconnectez-vous. » (sans ça, l'utilisateur ne
      //    comprendrait pas la redirection subite).
      //
      // ⚠️ **PAS de `router.refresh()`** — nouveau render RSC
      //    (page login). Aucun cache serveur à invalider (user pas
      //    authentifié).
      //
      // ⚠️ **PAS de `setSession` / `setQueryData` / `invalidateQueries`**
      //    — aucune session n'est créée par cet endpoint (le backend
      //    révoque TOUTES les sessions existantes mais n'en crée pas
      //    de nouvelle). Le user doit se re-login manuellement.
      router.push('/login?reset=1');
    },

    onError: (raw) => {
      const err = toApiError(raw);

      // ⚠️ **Pas de redirect** — l'utilisateur reste sur
      //    `/reset-password` avec le formulaire pré-rempli. Une faute
      //    de frappe sur le code ne doit PAS forcer un retour à
      //    `/forgot-password`.
      //
      // ⚠️ **Cas notables** (tous relayés tel quel par le composant) :
      //    - 400 `auth.challenge_invalid` → « Code invalide » (retry
      //      possible tant que < 5 essais) ;
      //    - 400 `auth.challenge_expired` → « Code expiré, demandez-en
      //      un nouveau » (redirect `/forgot-password` géré par le
      //      composant via un bouton "Renvoyer un code") ;
      //    - 400 `auth.challenge_attempts_exceeded` → « Trop d'essais,
      //      demandez un nouveau code » (idem) ;
      //    - 400 `auth.password_weak` → `err.problem.detail` contient
      //      la politique exacte (longueur min, complexité) — le
      //      composant l'affiche tel quel ;
      //    - 400 `auth.challenge_wrong_purpose` → bug backend (mauvais
      //      purpose) — log + toast générique ;
      //    - 404 / 5xx → « Service indisponible, réessayez ».
      options.onError?.(err);
      console.warn('[use-password-reset/confirm] erreur:', getErrorMessage(err));
    },
  });
}
