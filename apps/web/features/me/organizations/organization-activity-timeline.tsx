/**
 * Rôle : **Frise des rattachements récents** — présente les derniers
 * accès organisationnels sous forme de timeline verticale compacte.
 *
 * **Source de vérité** — strictement les champs exposés par
 * `GET /v1/me/organizations` :
 *   - `organization.joinedAt` (date ISO)
 *   - `organization.displayName`
 *   - `organization.kind`
 *
 * Le composant **ne prétend pas** présenter des événements d'audit.
 * Ce sont des rattachements réels avec leur date — pas des actions
 * d'utilisateurs. Pour les vrais événements d'audit (création, mise
 * à jour, suppression), le composant commun `<AuditTimeline>` sera
 * raccordé séparément quand un endpoint `/v1/audit` existera.
 *
 * **Composition** :
 *   - Titre + description en eyebrow (aligné avec l'empty state).
 *   - `<ol>` de max 5 événements, triés `joinedAt DESC` (plus récent
 *     en premier).
 *   - Marker double couche : halo `bg-primary/15` + dot
 *     `bg-primary size-1.5` — visuellement plus premium qu'un dot
 *     seul.
 *   - Ligne `bg-border/65` continue entre markers.
 *   - Timestamp relatif via `<DateDisplay variant="relative" />`
 *     (component commun).
 *
 * ⚠️ **Filtre `joinedAt`** — les orgs sans `joinedAt` sont écartées
 *    (`Boolean(organization.joinedAt)`). Le DTO le fournit toujours
 *    mais on ne présuppose pas.
 *
 * ⚠️ **Limite 5** — au-delà, la frise devient trop longue sur un
 *    dashboard non-scrollable. Pour voir l'historique complet, un
 *    lien "Voir tout" pointera vers une page dédiée `/me/activity`
 *    (V2).
 *
 * ⚠️ **Sans organisation** — `recentOrganizations.length === 0` →
 *    `return null` (pas de frise vide, cohérent avec le pattern
 *    "rien à afficher → rien").

 * ⚠️ **Classement stable** — en cas d'égalité `joinedAt` (rare mais
 *    possible), l'ordre d'insertion est conservé (sort stable JS).
 *    Pas besoin de tie-breaker sur `id`.

 * ⚠️ **Container** — `border-t` + marges responsives (`mx-5 sm:mx-8
 *    lg:mx-10`) alignées sur le dashboard header. Pas de fond, pas
 *    de shadow — s'inscrit dans le flux de la page.
 *
 * Dépend de :
 *   - `next-intl` (`useLocale`, `useTranslations`)
 *   - `@/components/common/date-display` (`DateDisplay`)
 *   - `@/features/me/organizations/api` (`MyOrganization`)
 *   - `@/i18n/routing` (`Locale`)
 *
 * Utilisé par :
 *   - `features/me/organizations/organization-dashboard.tsx`
 */

'use client';

import { useLocale, useTranslations } from 'next-intl';

import { DateDisplay } from '@/components/common/date-display';
import type { MyOrganization } from '@/features/me/organizations/api';
import type { Locale } from '@/i18n/routing';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTE
// ════════════════════════════════════════════════════════════════════════════

/** Nombre maximum de rattachements affichés. */
const MAX_VISIBLE = 5;

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

interface OrganizationActivityTimelineProps {
  /** Accès réels au workspace, avec leur date de rattachement API. */
  organizations: MyOrganization[];
}

export function OrganizationActivityTimeline({ organizations }: OrganizationActivityTimelineProps) {
  const locale = useLocale();
  const t = useTranslations('organizations.dashboard.activity');
  const tRoles = useTranslations('organizations.roles');

  const recentOrganizations = [...organizations]
    .filter((organization) => Boolean(organization.joinedAt))
    .sort(
      (first, second) => new Date(second.joinedAt).getTime() - new Date(first.joinedAt).getTime(),
    )
    .slice(0, MAX_VISIBLE);

  if (recentOrganizations.length === 0) return null;

  return (
    <section
      aria-labelledby="organization-activity-title"
      className="border-border/50 mx-5 mb-10 mt-2 border-t px-0 pt-6 sm:mx-8 lg:mx-10"
    >
      {/* ── En-tête ──────────────────────────────────────────────── */}
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-primary text-[10px] font-semibold uppercase tracking-[0.16em]">
            {t('eyebrow')}
          </p>
          <h2
            id="organization-activity-title"
            className="mt-1 text-base font-semibold tracking-tight"
          >
            {t('title')}
          </h2>
        </div>
        <p className="text-muted-foreground text-xs">{t('description')}</p>
      </div>

      {/* ── Frise ────────────────────────────────────────────────── */}
      <ol className="max-w-3xl">
        {recentOrganizations.map((organization, index) => {
          const isLast = index === recentOrganizations.length - 1;
          return (
            <li
              key={`${organization.id}-${organization.kind}`}
              className="relative flex min-w-0 gap-3 py-3"
            >
              {/* Marker double couche (halo + dot) */}
              <div className="flex w-5 shrink-0 flex-col items-center" aria-hidden="true">
                <span className="relative mt-1 flex size-2.5 items-center justify-center">
                  <span className="bg-primary/15 ring-background absolute inset-0 rounded-full ring-4" />
                  <span className="bg-primary relative size-1.5 rounded-full" />
                </span>
                {!isLast && (
                  <span className="bg-border/65 inset-s-2 absolute bottom-0 top-6 w-px" />
                )}
              </div>

              {/* Contenu */}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {t('joinedOrg', { name: organization.displayName })}
                </p>
                <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 text-xs">
                  <span>{tRoles(organization.kind)}</span>
                  <span aria-hidden="true">·</span>
                  <DateDisplay
                    value={organization.joinedAt}
                    variant="relative"
                    locale={locale as Locale}
                    className="tabular-nums"
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

OrganizationActivityTimeline.displayName = 'OrganizationActivityTimeline';
