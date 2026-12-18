/**
 * Rôle : Page d'acceptation d'une invitation (staff, client ou fournisseur).
 *
 * Flow :
 *   1. GET /v1/invitations/:token/preview (public) → kind + org info
 *   2. Affiche le contexte (« Vous êtes invité comme client de X »)
 *   3. Si non authentifié → CTA vers /login?next=/invitations/<token>
 *   4. Si authentifié → bouton « Accepter » → POST /v1/invitations/:token/accept
 *
 * Migration d'origine : 0024
 */

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { organizationPath } from '@/lib/utils/organization-path';

interface Preview {
  /** Identifiant de l'organisation invitante. */
  organizationId: string;
  /** Slug public de l'organisation, absent si aucun portail n'est publié. */
  organizationSlug: string | null;
  /** Nom affiché de l'organisation invitante. */
  organizationName: string;
  /** URL publique du logo de l'organisation, si disponible. */
  organizationLogoUrl: string | null;
  /** Type d'accès proposé par l'invitation. */
  kind: 'staff' | 'customer' | 'supplier';
  /** Rôle d'équipe proposé pour une invitation de type staff. */
  roleCode: string | null;
  /** Date d'expiration de l'invitation. */
  expiresAt: string;
}

/** Paramètres de la route d'acceptation d'invitation. */
interface Props {
  /** Locale et jeton reçus depuis le segment de route. */
  params: { locale: string; token: string };
}

/** URL de base du backend, surchargeable par l'environnement de déploiement. */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/**
 * Présente une invitation et permet à son destinataire de l'accepter.
 *
 * @param props Paramètres de route contenant la locale et le jeton d'invitation.
 * @returns Le statut, le contexte de l'invitation et son action d'acceptation.
 */
export default function InvitationAcceptPage({ params }: Props) {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await fetch(`${API_URL}/v1/invitations/${params.token}/preview`);
      if (!res.ok) {
        setError('Invitation introuvable ou expirée');
        return;
      }
      setPreview(await res.json());
    })();
  }, [params.token]);

  async function accept() {
    setAccepting(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/v1/invitations/${params.token}/accept`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.status === 401) {
        router.push(`/${params.locale}/login?next=/invitations/${params.token}`);
        return;
      }
      if (!res.ok) throw new Error(`accept: ${res.status}`);
      const body = (await res.json()) as {
        kind: 'staff' | 'customer' | 'supplier';
        organizationSlug: string | null;
        organizationId: string;
      };
      router.push(
        `/${params.locale}${organizationPath({
          id: body.organizationId,
          kind: body.kind,
          slug: body.organizationSlug,
        })}`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAccepting(false);
    }
  }

  if (!preview && !error) return <p className="p-10">Chargement…</p>;
  if (error) return <p className="text-error p-10">{error}</p>;

  return (
    <div className="container mx-auto max-w-md px-4 py-16 text-center">
      {preview!.organizationLogoUrl && (
        <Image
          src={preview!.organizationLogoUrl}
          alt=""
          width={64}
          height={64}
          sizes="64px"
          className="mx-auto mb-4 size-16 object-contain"
          unoptimized
        />
      )}
      <h1 className="text-2xl font-bold">{preview!.organizationName}</h1>
      <p className="text-muted-foreground mt-2">
        {preview!.kind === 'staff'
          ? `Vous êtes invité comme ${preview!.roleCode ?? 'membre'}`
          : preview!.kind === 'customer'
            ? 'Vous êtes invité comme client'
            : 'Vous êtes invité comme fournisseur'}
      </p>
      <button
        onClick={accept}
        disabled={accepting}
        className="bg-primary text-primary-foreground mt-8 rounded-md px-6 py-2 disabled:opacity-50"
      >
        {accepting ? 'Acceptation…' : 'Accepter l’invitation'}
      </button>
    </div>
  );
}
