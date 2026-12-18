export default async function Page({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;

  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">Catalogue</h1>
      <p className="text-muted-foreground mt-2">
        Le catalogue réel sera disponible après connexion au service de données.
      </p>
    </main>
  );
}
