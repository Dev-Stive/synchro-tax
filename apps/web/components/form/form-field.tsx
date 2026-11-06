/**
 * Rôle : Wrapper de champ de formulaire — encapsule le pattern `Field`
 * shadcn (`FieldLabel` + input + `FieldDescription` + `FieldError`)
 * dans une API stable, avec **slot `action`** pour placer un lien /
 * bouton à côté du label (ex. « Mot de passe oublié ? » sur le champ
 * password).
 *
 * ⚠️ **Pattern shadcn `field`** — `<Field>` / `<FieldLabel>` /
 *    `<FieldDescription>` / `<FieldError>`. Ce wrapper ajoute :
 *      - un `id` obligatoire (a11y : `htmlFor` + `aria-describedby`
 *        + `aria-invalid`) ;
 *      - un indicateur `required` (astérisque) ;
 *      - **un slot `action`** — ReactNode rendu à droite du label sur
 *        la même ligne (`flex justify-between`). Lien forgot-password,
 *        bouton « Générer », badge « Recommandé »… ;
 *      - priorité erreur > description (jamais les deux en même temps) ;
 *      - `data-invalid` propagé pour le styling conditionnel.
 *
 * ⚠️ **`action` — aligné baseline** — le wrapper du label utilise
 *    `items-baseline` (pas `items-center`), donc un lien texte de taille
 *    `text-xs` s'aligne visuellement sur la ligne de base du label
 *    `text-sm`. Un `<Button>` de taille icône serait désaligné — préférer
 *    un lien texte pour `action`.
 *
 * ⚠️ **SSR-safe** — pas de `'use client'` (pas de state, pas de hooks).
 *    Utilisable en Server Component si `children` est static.
 *
 * Dépend de :
 *   - `@workspace/ui/components/field` (`Field`, `FieldLabel`,
 *     `FieldDescription`, `FieldError`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/auth/login-form.tsx`
 *   - `components/auth/register-form.tsx`
 *   - `components/auth/password-reset-form.tsx`
 *   - `components/auth/mfa-challenge-form.tsx`
 *   - `components/auth/verify-form.tsx`
 *   - Tout form de la feature auth
 */

import type { ReactNode } from 'react';

import { Field, FieldDescription, FieldError, FieldLabel } from '@workspace/ui/components/field';
import { cn } from '@workspace/ui/lib/utils';

export interface FormFieldProps {
  /** ID unique — utilisé par `<label htmlFor>` + `aria-describedby`. */
  id: string;
  /** Label affiché au-dessus de l'input. */
  label?: string;
  /** Texte d'aide affiché sous l'input (remplacé par `error` si fourni). */
  description?: string;
  /** Message d'erreur — remplace `description` et active `data-invalid`. */
  error?: string;
  /** Si `true`, affiche un astérisque rouge à côté du label. */
  required?: boolean;
  /**
   * Slot action à droite du label — typiquement un lien texte
   * (`<button className="text-primary text-xs hover:underline">`).
   * Rendu dans un `flex justify-between` avec le label.
   */
  action?: ReactNode;
  /** L'input à rendre (Input, PasswordInput, SelectField, etc.). */
  children: ReactNode;
  /** Classe CSS additionnelle sur le wrapper `Field`. */
  className?: string;
}

/**
 * Wrapper de champ de formulaire réutilisable avec slot `action`.
 *
 * @example Champ simple
 *   ```tsx
 *   <FormField id="email" label="Email" required>
 *     <EmailInput id="email" value={email} onChange={setEmail} />
 *   </FormField>
 *   ```
 *
 * @example Champ password avec lien forgot à côté du label
 *   ```tsx
 *   <FormField
 *     id="password"
 *     label="Mot de passe"
 *     required
 *     action={
 *       <button
 *         type="button"
 *         onClick={onForgotPassword}
 *         className="text-primary text-xs font-medium hover:underline underline-offset-4"
 *       >
 *         Mot de passe oublié ?
 *       </button>
 *     }
 *   >
 *     <PasswordInput id="password" value={password} onChange={setPassword} />
 *   </FormField>
 *   ```
 */
export function FormField({
  id,
  label,
  description,
  error,
  required = false,
  action,
  children,
  className,
}: FormFieldProps) {
  const describedBy = error ? `${id}-error` : description ? `${id}-description` : undefined;

  return (
    <Field className={cn('gap-2', className)} data-invalid={error ? true : undefined}>
      {label && (
        <div className="flex items-baseline justify-between gap-2">
          <FieldLabel htmlFor={id} className="text-sm font-medium">
            {label}
            {required && (
              <span className="text-destructive ml-0.5" aria-hidden="true">
                *
              </span>
            )}
          </FieldLabel>
          {action && <div className="text-muted-foreground shrink-0 text-xs">{action}</div>}
        </div>
      )}

      <div aria-describedby={describedBy}>{children}</div>

      {description && !error && (
        <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      )}

      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}
