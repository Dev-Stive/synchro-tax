'use client';

import { useSearchParams } from 'next/navigation';

import { MfaChallengeForm } from '@/features/auth/components/mfa-challenge-form';
import { useMfaChallenge } from '@/features/auth/hooks/use-mfa-challenge';

/**
 * Page MFA — cible de la redirection du hook `use-login` en cas de
 * 401 `auth.mfa_required`.
 *
 * ⚠️ **Lecture du `challengeToken` depuis `?token=`** — le token est
 *    passé en query string par `use-login`. Il est signé HMAC côté
 *    backend (non-forgeable), TTL 5 min.
 *
 * ⚠️ **Pas de re-validation du mot de passe** — le token prouve que
 *    l'étape 1 (password) a réussi. Le formulaire MFA ne collecte QUE
 *    le code TOTP ou recovery.
 *
 * ⚠️ **Gestion `token` absent** — si l'utilisateur arrive sur `/mfa`
 *    sans token (accès direct, bookmark cassé), on le renvoie vers
 *    `/login` (aucun état valide à présenter).
 */
export default function MfaPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const mfa = useMfaChallenge({ onInvalidCode: setError });

  if (!token) {
    // Pas de token → accès direct invalide, redirect /login côté client
    // (ou géré par la page via useEffect + router.replace('/login'))
    return <NoTokenFallback />;
  }

  if (!token) {
    // Accès direct sans token → redirection login.
    // (Le token est obligatoire — il porte l'userId signé.)
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-2xl font-semibold">Session expirée</h1>
        <p className="text-muted-foreground mt-2">Le challenge MFA a expiré. Reconnectez-vous.</p>
        <a href="/login" className="text-primary mt-4 inline-block underline">
          Retour à la connexion
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md p-8">
      <h1 className="text-2xl font-semibold">Vérification en 2 étapes</h1>
      <p className="text-muted-foreground mt-2">
        Saisissez le code à 6 chiffres généré par votre application d'authentification, ou utilisez
        un code de secours.
      </p>
      <MfaChallengeForm challengeToken={token} />
    </div>
  );
}
