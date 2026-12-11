import { Link } from '@/i18n/navigation';
import { listDeclarationCases } from '@/features/declarations/declaration-cases/api';
import { requireOrganization } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { PERMISSION } from '@/lib/constants/permissions';
import { isApiError } from '@/lib/api/errors';

const declarationStatuses = [
  'draft',
  'prepared',
  'awaiting_review',
  'ready',
  'submitting',
  'submitted',
  'accepted',
  'rejected',
  'error',
  'cancelled',
] as const;

function firstSearchValue(value: string | string[] | undefined): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === 'string' ? candidate.trim() || undefined : undefined;
}

export default async function DeclarationCasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
  searchParams: Promise<{ status?: string | string[]; cursor?: string | string[] }>;
}) {
  const [{ locale, organizationId }, query] = await Promise.all([params, searchParams]);
  const { session } = await requireOrganization(organizationId, locale);
  const canPrepare = hasPermission(
    new Set(session.organizationPermissions[organizationId] ?? []),
    PERMISSION.DECLARATIONS_PREPARE,
  );

  const requestedStatus = firstSearchValue(query.status);
  const status = declarationStatuses.find((candidate) => candidate === requestedStatus);
  const cursor = firstSearchValue(query.cursor);

  let page: Awaited<ReturnType<typeof listDeclarationCases>>;
  try {
    page = await listDeclarationCases(organizationId, { status, cursor });
  } catch (error) {
    // A stale or truncated pagination URL should recover to page one rather
    // than making the whole Server Component fail with a 400 error.
    if (
      !cursor ||
      !isApiError(error) ||
      error.problem.type !== 'https://guc.cm/errors/invalid-cursor'
    ) {
      throw error;
    }
    page = await listDeclarationCases(organizationId, { status });
  }
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-8">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Déclarations</h1>
          <p className="text-muted-foreground text-sm">
            Dossiers de déclaration de cette organisation.
          </p>
        </div>
        {canPrepare && (
          <Link
            className="bg-primary text-primary-foreground rounded-md px-4 py-2"
            href={`/o/${organizationId}/declarations/declaration-cases/new`}
          >
            Nouveau brouillon
          </Link>
        )}
      </header>
      <form
        className="flex gap-2"
        action={`/${locale}/o/${organizationId}/declarations/declaration-cases`}
      >
        <label className="sr-only" htmlFor="status">
          Filtrer par statut
        </label>
        <select
          className="bg-background rounded-md border px-3 py-2"
          id="status"
          name="status"
          defaultValue={status ?? ''}
        >
          <option value="">Tous les statuts</option>
          {declarationStatuses.map((statusOption) => (
            <option key={statusOption} value={statusOption}>
              {statusOption}
            </option>
          ))}
        </select>
        <button className="rounded-md border px-3 py-2" type="submit">
          Filtrer
        </button>
      </form>
      {page.items.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border p-6 text-sm">
          Aucun dossier pour ce filtre.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="p-3">Référence</th>
                <th className="p-3">Statut</th>
                <th className="p-3">Type</th>
                <th className="p-3">Créé le</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((item) => (
                <tr className="border-b last:border-0" key={item.id}>
                  <td className="p-3">
                    <Link
                      className="font-medium underline-offset-4 hover:underline"
                      href={`/o/${organizationId}/declarations/declaration-cases/${item.id}`}
                    >
                      {item.reference}
                    </Link>
                  </td>
                  <td className="p-3">{item.status}</td>
                  <td className="p-3">{item.kind}</td>
                  <td className="p-3">{new Date(item.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page.nextCursor && (
        <Link
          className="inline-flex rounded-md border px-4 py-2 text-sm"
          href={`/o/${organizationId}/declarations/declaration-cases?${new URLSearchParams({ ...(status ? { status } : {}), cursor: page.nextCursor })}`}
        >
          Dossiers suivants
        </Link>
      )}
    </main>
  );
}
