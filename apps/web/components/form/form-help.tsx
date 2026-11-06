/**
 * Rôle : Texte d'aide (hint) sous un champ ou au-dessus d'une section.
 * Contrairement à `FormField.description` qui est INLINE sous un input
 * spécifique, `FormHelp` est un bloc indépendant (ex. « Le mot de passe
 * doit contenir 12 caractères » sous un form d'inscription).
 *
 * ⚠️ **Pas d'icône par défaut** — un hint n'est pas une alerte. Le
 *    style est muted-foreground, taille sm, pas de bordure. Si vous
 *    voulez une icône (info), passer `icon` explicitement.
 *
 * ⚠️ **`aria-live="polite"`** — un hint qui change dynamiquement
 *    (ex. checklist qui se met à jour) doit être annoncé sans
 *    interrompre. `polite` = queue après l'annonce courante.
 *
 * Dépend de :
 *   - `@workspace/ui/lib/utils` (`cn`)
 *   - `@hugeicons/react` + `@hugeicons/core-free-icons` (optionnel —
 *     uniquement si `icon` est fourni)
 *
 * Utilisé par :
 *   - `components/auth/login-form.tsx` (aide sur l'identifiant de connexion)
 *   - Tout formulaire nécessitant un hint indépendant d'un champ
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

import type { ReactNode } from 'react';
import type { IconSvgElement } from '@hugeicons/react';

import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from '@workspace/ui/lib/utils';

export interface FormHelpProps {
  /** Contenu du hint (texte ou JSX, ex. checklist). */
  children: ReactNode;
  /** Icône optionnelle à gauche du texte. */
  icon?: IconSvgElement;
  /** Classe CSS additionnelle. */
  className?: string;
}

/**
 * Texte d'aide sous un champ ou une section.
 *
 * @example Hint simple
 *   ```tsx
 *   <FormHelp>Utilisez au moins 12 caractères.</FormHelp>
 *   ```
 *
 * @example Hint avec icône
 *   ```tsx
 *   import { InformationCircleIcon } from '@hugeicons/core-free-icons';
 *
 *   <FormHelp icon={InformationCircleIcon}>
 *     Votre mot de passe doit contenir une majuscule, une minuscule,
 *     un chiffre et un caractère spécial.
 *   </FormHelp>
 *   ```
 */
export function FormHelp({ children, icon, className }: FormHelpProps) {
  return (
    <p
      className={cn('text-muted-foreground flex items-start gap-1.5 text-xs', className)}
      aria-live="polite"
    >
      {icon && (
        <HugeiconsIcon icon={icon} className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{children}</span>
    </p>
  );
}
