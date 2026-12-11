import { Link } from '@/i18n/navigation';
import {
  getDeclarationCase,
  listDeclarationEvents,
  listDeclarationReviewFlags,
} from '@/features/declarations/declaration-cases/api';
import { requireOrganization } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { PERMISSION } from '@/lib/constants/permissions';
import {
  approveDeclaration,
  confirmDeclaration,
  createDeclarationAmendment,
  prepareDeclaration,
  recordDeclarationSubmission,
  rejectDeclaration,
  requestDeclarationReview,
  resolveDeclarationFlag,
  startDeclarationSubmission,
  updateDeclarationDraft,
} from './actions';

export default async function DeclarationCaseDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { id, locale, organizationId } = await params;
  const { session } = await requireOrganization(organizationId, locale);
  const permissions = new Set(session.organizationPermissions[organizationId] ?? []);
  const canPrepare = hasPermission(permissions, PERMISSION.DECLARATIONS_PREPARE);
  const canApprove = hasPermission(permissions, PERMISSION.DECLARATIONS_APPROVE);
  const canSubmit = hasPermission(permissions, PERMISSION.DECLARATIONS_SUBMIT);
  const prepare = prepareDeclaration.bind(null, locale, organizationId, id);
  const updateDraft = updateDeclarationDraft.bind(null, locale, organizationId, id);
  const requestReview = requestDeclarationReview.bind(null, locale, organizationId, id);
  const approve = approveDeclaration.bind(null, locale, organizationId, id);
  const submit = startDeclarationSubmission.bind(null, locale, organizationId, id);
  const recordSubmission = recordDeclarationSubmission.bind(null, locale, organizationId, id);
  const confirm = confirmDeclaration.bind(null, locale, organizationId, id);
  const reject = rejectDeclaration.bind(null, locale, organizationId, id);
  const createAmendment = createDeclarationAmendment.bind(null, locale, organizationId, id);
  const [declaration, events, flags] = await Promise.all([
    getDeclarationCase(organizationId, id),
    listDeclarationEvents(organizationId, id),
    listDeclarationReviewFlags(organizationId, id),
  ]);

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-8">
      <header className="space-y-2">
        <Link
          className="text-sm underline"
          href={`/${locale}/o/${organizationId}/declarations/declaration-cases`}
        >
          ← Retour aux déclarations
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-muted-foreground text-sm">Dossier de déclaration</p>
            <h1 className="text-2xl font-semibold">{declaration.reference}</h1>
          </div>
          <span className="rounded-full border px-3 py-1 text-sm">{declaration.status}</span>
        </div>
      </header>
      <section className="grid gap-4 rounded-lg border p-5 sm:grid-cols-2">
        <Info label="Type" value={declaration.kind} />
        <Info label="Obligation" value={declaration.obligation_id} />
        <Info label="Calcul" value={declaration.calculation_id ?? 'Non associé'} />
        <Info label="Mode sandbox" value={declaration.is_sandbox ? 'Oui' : 'Non'} />
        <Info label="Préparée le" value={date(declaration.prepared_at)} />
        <Info label="Soumise le" value={date(declaration.submitted_at)} />
        <Info label="Référence externe" value={declaration.external_reference ?? 'Aucune'} />
        <Info label="Revue requise" value={declaration.review_required ? 'Oui' : 'Non'} />
      </section>
      {canPrepare && declaration.status === 'draft' && (
        <form action={prepare} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
          <label className="min-w-64 flex-1 space-y-1 text-sm">
            <span className="font-medium">Identifiant du calcul fiscal</span>
            <input
              className="bg-background w-full rounded-md border px-3 py-2"
              name="calculation_id"
              required
              type="text"
            />
          </label>
          <button className="bg-primary text-primary-foreground rounded-md px-4 py-2" type="submit">
            Préparer le dossier
          </button>
        </form>
      )}
      {canPrepare && declaration.status === 'draft' && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">Modifier le brouillon</summary>
          <form action={updateDraft} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">
              Référence
              <input
                className="bg-background rounded-md border px-3 py-2"
                name="reference"
                defaultValue={declaration.reference}
                required
              />
            </label>
            <label className="grid gap-1 text-sm">
              Identifiant du calcul fiscal
              <input
                className="bg-background rounded-md border px-3 py-2"
                name="calculation_id"
                defaultValue={declaration.calculation_id ?? ''}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Identifiant de l’exercice fiscal
              <input
                className="bg-background rounded-md border px-3 py-2"
                name="fiscal_year_id"
                defaultValue={declaration.fiscal_year_id ?? ''}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="is_sandbox" defaultChecked={declaration.is_sandbox} />{' '}
              Dossier sandbox
            </label>
            <button
              className="w-fit rounded-md border px-4 py-2 text-sm sm:col-span-2"
              type="submit"
            >
              Enregistrer les modifications
            </button>
          </form>
        </details>
      )}
      {declaration.status === 'prepared' && (canPrepare || canApprove) && (
        <div className="flex flex-wrap gap-3 rounded-lg border p-4">
          {canPrepare && declaration.review_required && (
            <form action={requestReview} className="flex flex-1 gap-2">
              <input
                className="bg-background min-w-48 flex-1 rounded-md border px-3 py-2 text-sm"
                name="note"
                placeholder="Note pour la revue (facultatif)"
              />
              <button className="rounded-md border px-4 py-2 text-sm" type="submit">
                Demander la revue
              </button>
            </form>
          )}
          {canApprove && (
            <form action={approve} className="flex gap-2">
              <input
                className="bg-background min-w-48 rounded-md border px-3 py-2 text-sm"
                name="note"
                placeholder="Note de revue (facultatif)"
              />
              <button
                className="bg-primary text-primary-foreground rounded-md px-4 py-2"
                type="submit"
              >
                Approuver
              </button>
            </form>
          )}
        </div>
      )}
      {canApprove && declaration.status === 'awaiting_review' && (
        <form action={approve} className="flex flex-wrap gap-2 rounded-lg border p-4">
          <input
            className="bg-background min-w-48 flex-1 rounded-md border px-3 py-2 text-sm"
            name="note"
            placeholder="Note de revue (facultatif)"
          />
          <button className="bg-primary text-primary-foreground rounded-md px-4 py-2" type="submit">
            Approuver
          </button>
        </form>
      )}
      {canSubmit && (declaration.status === 'ready' || declaration.status === 'error') && (
        <form action={submit} className="rounded-lg border p-4">
          <p className="mb-3 text-sm">
            Le dépôt sera suivi manuellement. Après le dépôt sur le portail fiscal, enregistre la
            référence reçue.
          </p>
          <button className="bg-primary text-primary-foreground rounded-md px-4 py-2" type="submit">
            {declaration.status === 'error'
              ? 'Relancer le suivi du dépôt'
              : 'Démarrer le suivi du dépôt'}
          </button>
        </form>
      )}
      {canSubmit && declaration.status === 'submitting' && (
        <form
          action={recordSubmission}
          className="flex flex-wrap items-end gap-3 rounded-lg border p-4"
        >
          <label className="min-w-64 flex-1 space-y-1 text-sm">
            <span className="font-medium">Référence du dépôt (facultatif)</span>
            <input
              className="bg-background w-full rounded-md border px-3 py-2"
              name="external_reference"
            />
          </label>
          <button className="bg-primary text-primary-foreground rounded-md px-4 py-2" type="submit">
            Enregistrer le dépôt effectué
          </button>
        </form>
      )}
      {canSubmit && declaration.status === 'submitted' && (
        <form action={confirm} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
          <label className="min-w-64 flex-1 space-y-1 text-sm">
            <span className="font-medium">Référence de confirmation fiscale</span>
            <input
              className="bg-background w-full rounded-md border px-3 py-2"
              name="external_reference"
              required
            />
          </label>
          <button className="bg-primary text-primary-foreground rounded-md px-4 py-2" type="submit">
            Confirmer l’acceptation
          </button>
          <p className="text-muted-foreground w-full text-xs">
            La preuve de dépôt doit déjà être jointe, analysée et déclarée propre dans les
            documents.
          </p>
        </form>
      )}
      {canSubmit && declaration.status === 'submitted' && (
        <form
          action={reject}
          className="border-destructive/40 flex flex-wrap items-end gap-3 rounded-lg border p-4"
        >
          <label className="min-w-64 flex-1 space-y-1 text-sm">
            <span className="font-medium">Motif de rejet communiqué par l’administration</span>
            <input
              className="bg-background w-full rounded-md border px-3 py-2"
              name="reason"
              required
            />
          </label>
          <button
            className="border-destructive/40 rounded-md border px-4 py-2 text-sm"
            type="submit"
          >
            Enregistrer le rejet
          </button>
        </form>
      )}
      {canPrepare && (declaration.status === 'submitted' || declaration.status === 'accepted') && (
        <form action={createAmendment} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <h2 className="font-semibold">Créer une déclaration rectificative</h2>
            <p className="text-muted-foreground text-sm">
              Le brouillon reprend l’obligation de ce dossier.
            </p>
          </div>
          <label className="space-y-1 text-sm">
            <span>Référence</span>
            <input
              className="bg-background w-full rounded-md border px-3 py-2"
              name="reference"
              placeholder="TVA-2026-0002"
              required
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>Motif de rectification</span>
            <input
              className="bg-background w-full rounded-md border px-3 py-2"
              name="amendment_reason"
              minLength={3}
              required
            />
          </label>
          <button className="w-fit rounded-md border px-4 py-2 text-sm sm:col-span-2" type="submit">
            Créer le brouillon rectificatif
          </button>
        </form>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Alertes de revue ouvertes</h2>
        {flags.length === 0 ? (
          <p className="text-muted-foreground rounded-md border p-4 text-sm">
            Aucune alerte ouverte.
          </p>
        ) : (
          flags.map((flag) => (
            <article className="rounded-md border p-4" key={flag.id}>
              <p className="font-medium">
                {flag.reason === 'entry_corrected' ? 'Écriture corrigée' : 'Écriture annulée'}
              </p>
              <p className="text-muted-foreground mb-3 text-sm">
                Écriture {flag.accounting_entry_id} · détectée le {date(flag.detected_at)}
              </p>
              {canPrepare && (
                <form
                  action={resolveDeclarationFlag.bind(null, locale, organizationId, id, flag.id)}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    className="bg-background min-w-48 flex-1 rounded-md border px-3 py-2 text-sm"
                    name="note"
                    placeholder="Note expliquant la résolution"
                    required
                  />
                  <button className="rounded-md border px-3 py-2 text-sm" type="submit">
                    Résoudre par note
                  </button>
                </form>
              )}
            </article>
          ))
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Historique</h2>
        {events.length === 0 ? (
          <p className="text-muted-foreground rounded-md border p-4 text-sm">
            Aucun événement enregistré.
          </p>
        ) : (
          <ol className="space-y-3 border-l pl-5">
            {events.map((event) => (
              <li className="relative rounded-md border p-4" key={event.id}>
                <span className="bg-primary absolute -left-[1.65rem] top-5 h-2 w-2 rounded-full" />
                <p className="font-medium">
                  {event.to_status
                    ? `${event.from_status ?? 'Créé'} → ${event.to_status}`
                    : event.event_type}
                </p>
                <p className="text-muted-foreground text-sm">
                  {date(event.occurred_at)}
                  {event.note ? ` · ${event.note}` : ''}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs uppercase tracking-wide">{label}</p>
      <p className="mt-1 break-all text-sm">{value}</p>
    </div>
  );
}

function date(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—';
}
