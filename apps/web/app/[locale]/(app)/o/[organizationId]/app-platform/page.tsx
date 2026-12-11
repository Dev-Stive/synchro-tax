export default function AppPlatformPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6 md:p-8">
      <p className="text-primary text-sm font-medium">APPLICATIONS</p>
      <h1 className="text-2xl font-semibold">Abonnements et installations</h1>
      <p className="text-muted-foreground">
        Les abonnements et installations ne sont pas encore gérés par des routes backend actives.
        Cette page n’affiche donc aucun abonnement fictif et ne propose pas de souscription.
      </p>
      <div role="status" className="rounded-md border p-4 text-sm">
        <p className="font-medium">Gestion des abonnements indisponible</p>
        <p className="text-muted-foreground mt-1">
          Le backend devra exposer les lectures et les opérations de cycle de vie avant que ces
          parcours puissent être activés.
        </p>
      </div>
    </main>
  );
}
