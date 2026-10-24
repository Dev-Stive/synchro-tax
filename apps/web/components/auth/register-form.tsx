'use client';

/**
 * Rôle : Formulaire d'inscription : full_name, email OU phone_e164, password, confirm_password, 2 consentements (terms_of_use + personal_data_processing). Sélecteur de langue. Après succès → /verify avec challengeId. Valide l'email en minuscules et le téléphone E.164.
 *
 * Dépend de :
 *   - apps/web/features/auth/schemas/index.ts
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : users, user_consents, verification_challenges
 *
 * À implémenter :
 *   - export function RegisterForm()
 *   - async function onSubmit(values: RegisterDto)
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Autocomplete : name, email, new-password.
 *   - Les consentements doivent être explicitement cochés (pas pré-cochés).
 *   - Liens CGU et politique de confidentialité dans de nouveaux onglets.
 *
 * Migrations d'origine : 0002_identity
 */
import type { ReactNode } from 'react';

export interface RegisterFormProps {
  children?: ReactNode;
}

/** Composant RegisterForm — squelette à compléter. */
export function RegisterForm({ children }: RegisterFormProps) {
  return <div data-component="register-form">{children}</div>;
}
