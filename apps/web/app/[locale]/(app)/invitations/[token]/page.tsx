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

interface Preview {
  organizationId: string;
  organizationSlug: string | null;
  organizationName: string;
  organizationLogoUrl: string | null;
  kind: 'staff' | 'customer' | 'supplier';
  roleCode: string | null;
  expiresAt: string;
}

interface Props {
  params: { locale: string; token: string };
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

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
        kind: string;
        organizationSlug: string | null;
        organizationId: string;
      };
      if (body.kind === 'staff') {
        router.push(`/${params.locale}/o/${body.organizationId}/dashboard`);
      } else if (body.organizationSlug) {
        router.push(`/${params.locale}/portal/${body.organizationSlug}`);
      } else {
        router.push(`/${params.locale}/me/organizations`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAccepting(false);
    }
  }

  if (!preview && !error) return <p className="p-10">Chargement…</p>;
  if (error) return <p className="p-10 text-red-600">{error}</p>;

  return (
    <div className="container mx-auto max-w-md px-4 py-16 text-center">
      {preview!.organizationLogoUrl && (
        <img src={preview!.organizationLogoUrl} alt="" className="mx-auto mb-4 h-16 w-16" />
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
