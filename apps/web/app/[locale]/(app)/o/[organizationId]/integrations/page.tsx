export default function IntegrationsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6 md:p-8">
      <p className="text-primary text-sm font-medium">INTÉGRATIONS</p>
      <h1 className="text-2xl font-semibold">Connexions de l’organisation</h1>
      <p className="text-muted-foreground">
        L’API ne fournit pas encore de route active pour lister les connexions ni leur état. Aucun
        fournisseur n’est affiché comme connecté tant que cette information ne vient pas du serveur.
      </p>
      <div role="status" className="rounded-md border p-4 text-sm">
        <p className="font-medium">État des connexions indisponible</p>
        <p className="text-muted-foreground mt-1">
          La configuration et le suivi des connexions seront accessibles après l’activation des
          routes backend d’intégration.
        </p>
      </div>
    </main>
  );
}
