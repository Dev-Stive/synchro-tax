/**
 * Rôle : **État "organisation introuvable"** — remplace `notFound()`
 * sur la page `/login/[slug]` (et peut aussi servir sur
 * `(public)/organizations/[slug]`) quand un slug ne correspond à
 * aucune organisation **publiée** sur le marketplace.
 *
 * Rend une **illustration SVG** (pas une icône — c'est le cœur
 * visuel de l'écran), un titre, une description contextualisée (avec
 * le slug), et un **bouton retour** configurable. Aucun fond, aucune
 * card — le composant s'insère directement dans le layout parent
 * (`<AuthSplitLayout>`, `<PageContainer>`, etc.).
 *
 * **3 variantes implicites via le conteneur parent** :
 *
 *   1. **Auth split** — insertion dans la colonne form (1/3) de
 *      `<AuthSplitLayout>` → illustration `max-w-xs`, backdrop card
 *      géré par le split.
 *   2. **Page publique** — insertion dans `<PageContainer size="default">`
 *      → illustration `max-w-sm`, padding géré par le conteneur.
 *   3. **Page pleine** — insertion directe dans un `<main>` flex-center
 *      → illustration `max-w-md`, centrage via le parent.
 *
 * ⚠️ **Distinct de `<EmptyState>` et `<ErrorState>`** — `EmptyState`
 *    = rien à afficher (contenu neutre). `ErrorState` = quelque chose
 *    s'est mal passé (fetch KO, 500). `OrganizationNotFound` = cas
 *    métier spécifique (slug inconnu / non publié / org fermée) →
 *    ton **neutre** + **illustration** + retour vers un point d'entrée
 *    sûr.
 *
 * ⚠️ **Pas de `notFound()`** — `notFound()` affiche la page 404
 *    racine (`app/not-found.tsx`) qui casse le contexte auth (pas de
 *    branding org, pas de back button vers `/login`). Ici, on
 *    conserve le split + on propose un retour explicite.
 *
 * ⚠️ **Anti-énumération** — même rendu pour « slug inexistant » et
 *    « org non publiée » (pas de distinction visuelle). Ne PAS exposer
 *    « org existe mais non publiée » (révélerait l'existence d'une
 *    org en préparation).
 *
 * ⚠️ **`slug` optionnel** — si fourni, affiché dans la description
 *    (« L'organisation “acme” n'existe pas… »). Utile pour le
 *    support. Laisser vide sur les pages où le slug n'est pas fiable.
 *
 * ⚠️ **`backHref` défaut `/login`** — le flux auth est le plus
 *    fréquent, mais on peut passer `backHref="/marketplace"` ou
 *    `backHref="/"` selon le contexte d'appel.
 *
 * ⚠️ **`action` slot** — permet d'ajouter un second bouton (ex.
 *    « Voir le marketplace », « Demander l'accès »). Le composant ne
 *    présuppose RIEN sur son contenu.
 *
 * ⚠️ **RSC-safe** — pas de `'use client'`, aucun state, aucun hook.
 *    Le `<Link>` de `@/i18n/navigation` est un client component
 *    (frontière gérée par Next.js), le reste est pur JSX.
 *
 * Dépend de :
 *   - `@/i18n/navigation` (`Link` — locale-aware)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/core-free-icons` (`ArrowLeft01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx` — quand le lookup
 *     de l'org retourne `null`
 *   - `app/[locale]/(public)/organizations/[slug]/page.tsx` (futur)
 *     — même pattern pour la vitrine publique d'une org
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

import type { ReactNode } from 'react';

import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Link } from '@/i18n/navigation';
import { Button } from '@workspace/ui/components/button';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<OrganizationNotFound>`.
 */
export interface OrganizationNotFoundProps {
  /**
   * Slug recherché (optionnel). Affiché dans la description pour
   * aider au diagnostic. `undefined` → message générique.
   */
  slug?: string;

  /**
   * Titre principal. Défaut : `'Organisation introuvable'`.
   */
  title?: string;

  /**
   * Description custom. Si absent, construite depuis `slug` :
   *   - avec slug → `« L'organisation “acme” n'existe pas ou n'est pas
   *     publiée sur le portail. »`
   *   - sans slug → `« Cette organisation n'existe pas ou n'est pas
   *     publiée sur le portail. »`
   */
  description?: string;

  /**
   * Source de l'illustration. Défaut :
   * `'/illustrations/org-not-found.svg'` (fichier à placer dans
   * `apps/web/public/illustrations/`).
   */
  illustrationSrc?: string;

  /**
   * Alt text de l'illustration. Défaut : `''` (décoratif — le titre
   * porte l'information accessible).
   */
  illustrationAlt?: string;

  /**
   * Destination du bouton retour. Défaut : `'/login'`.
   */
  backHref?: string;

  /**
   * Libellé du bouton retour. Défaut : `'Retour au login'`.
   */
  backLabel?: string;

  /**
   * Action secondaire (slot ReactNode). Utile pour ajouter un second
   * bouton (« Voir le marketplace », « Demander l'accès », etc.).
   */
  action?: ReactNode;

  /**
   * Classe CSS additionnelle sur le conteneur racine.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * État "organisation introuvable" — illustration + titre + description
 * + bouton retour.
 *
 * @example Dans `<AuthSplitLayout>` (login/[slug])
 *   ```tsx
 *   if (!organization) {
 *     return (
 *       <AuthSplitLayout variant="login" backHref="/login">
 *         <OrganizationNotFound slug={slug} backHref="/login" />
 *       </AuthSplitLayout>
 *     );
 *   }
 *   ```
 *
 * @example Page publique (avec action secondaire)
 *   ```tsx
 *   <PageContainer size="default">
 *     <OrganizationNotFound
 *       slug={slug}
 *       backHref="/marketplace"
 *       backLabel="Retour au marketplace"
 *       action={
 *         <Button render={<Link href="/support" />} variant="outline">
 *           Contacter le support
 *         </Button>
 *       }
 *     />
 *   </PageContainer>
 *   ```
 *
 * @example Page pleine (sans layout)
 *   ```tsx
 *   <div className="flex min-h-svh items-center justify-center p-6">
 *     <OrganizationNotFound slug={slug} className="max-w-lg" />
 *   </div>
 *   ```
 */
export function OrganizationNotFound({
  slug,
  title = 'Organisation introuvable',
  description,
  illustrationSrc = '/illustrations/org-not-found.svg',
  illustrationAlt = '',
  backHref = '/login',
  backLabel = 'Retour au login',
  action,
  className,
}: OrganizationNotFoundProps) {
  const resolvedDescription =
    description ??
    (slug
      ? `L’organisation « ${slug} » n’existe pas ou n’est pas publiée sur le portail.`
      : 'Cette organisation n’existe pas ou n’est pas publiée sur le portail.');

  return (
    <div
      className={cn('flex flex-col items-center justify-center py-10 text-center', className)}
      role="status"
      aria-live="polite"
    >
      {/* Illustration */}
      <img
        src={illustrationSrc}
        alt={illustrationAlt}
        className="w-full max-w-xs select-none md:max-w-sm"
        width={400}
        height={320}
        loading="eager"
        draggable={false}
      />

      {/* Titre */}
      <h1 className="text-foreground mt-8 text-2xl font-bold tracking-tight md:text-3xl">
        {title}
      </h1>

      {/* Description */}
      <p className="text-muted-foreground mt-3 max-w-md text-sm leading-6">{resolvedDescription}</p>

      {/* Actions */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button render={<Link href={backHref} />} variant="default" className="h-11 gap-2 px-5">
          <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Button>
        {action}
      </div>
    </div>
  );
}

OrganizationNotFound.displayName = 'OrganizationNotFound';
