import { DemoUserProfilePage } from '@/components/auth/demo-user-security';
import { isMockAuthEnabled } from '@/lib/auth/mock-auth';
import { requireSession } from '@/lib/auth/session';

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (isMockAuthEnabled()) {
    const session = await requireSession(locale);
    return <DemoUserProfilePage user={session.user} />;
  }

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-semibold">Profil utilisateur</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Les informations du profil seront chargees depuis votre compte.
      </p>
    </main>
  );
}
