/** Chargement centré et localisé des contenus de l'espace organisationnel. */
import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function OrganizationLoading() {
  return <RouteLoadingState variant="centered" className="min-h-full flex-1" />;
}
