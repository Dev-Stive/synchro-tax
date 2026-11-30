'use client';

/**
 * Rôle : état initial accessible et cohérent pour les pages.
 *
 * À utiliser lorsqu'une route client attend sa première query avant de
 * pouvoir afficher son contenu. Les rechargements avec des données déjà
 * présentes restent dans la page et utilisent ses états de chargement inline.
 */
import { Spinner } from '@/components/common/loading';
import { PageContainer } from '@/components/layout/page-container';

/** Props de l'état de chargement initial d'une page. */
export interface PageLoadingProps {
  /** Libellé traduit de la ressource qui est en cours de chargement. */
  label: string;
}

/**
 * Rend le chargement initial.
 *
 * @param props Libellé accessible et visible du chargement.
 * @returns Conteneur de page avec une annonce de statut et les points animés.
 */
export function PageLoading({ label }: PageLoadingProps): React.JSX.Element {
  return (
    <PageContainer as="main" size="wide">
      <div
        role="status"
        aria-live="polite"
        className="text-muted-foreground flex min-h-64 flex-col items-center justify-center gap-2"
      >
        <Spinner size="lg" ariaLabel={label} />
        <span>{label}</span>
      </div>
    </PageContainer>
  );
}
