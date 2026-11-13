/**
 * Rôle : Layout du portail client/fournisseur d'une organisation.
 *
 * Ce layout charge l'organisation publiée pour l'habillage (logo, thème).
 * Si elle n'est plus disponible, l'utilisateur revient au sélecteur
 * d'organisations avec un message explicite au lieu d'une page 404.
 *
 * ⚠️ Aucun contrôle de permission ici — le backend protège les données
 *    via RLS. Un client ne voit QUE ses propres factures (policy
 *    `invoices_party_self_read`, 0024).
 *
 * Migration d'origine : 0024
 */

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getPublicOrganization } from '@/features/marketplace/api';
import { dashboardPaths } from '@/lib/constants/routes';

interface Props {
  children: React.ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}

export default async function PortalLayout({ children, params }: Props) {
  const { locale, slug } = await params;
  const org = await getPublicOrganization(slug);
  if (!org) {
    redirect(`/${locale}${dashboardPaths.home}?portalError=unavailable`);
  }

  // Vérifie la présence du cookie de session (garde optimiste — le vrai
  // contrôle est fait côté API).
  const cookieHeader = (await headers()).get('cookie') ?? '';
  if (!cookieHeader.includes('guc_session=')) {
    redirect(`/${locale}/login/${slug}?next=/portal/${slug}`);
  }

  return (
    <div className="bg-background min-h-screen">
      <header className="bg-background border-b px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          {org.logoUrl && <img src={org.logoUrl} alt="" className="h-8 w-8" />}
          <span className="font-semibold">{org.displayName} — Espace client</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
    </div>
  );
}
