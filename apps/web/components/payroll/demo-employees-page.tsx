'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Plus,
  Search,
  UserRound,
  Users,
  X,
} from 'lucide-react';

import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Link } from '@/i18n/navigation';
import { demoEmployees, type DemoEmployee } from '@/features/payroll/employees/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type EmployeeStatus = 'active' | 'former';
const today = '2026-11-22';
const inputClass =
  'mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const readableDate = (value: string) => dateFormat.format(new Date(`${value}T12:00:00Z`));

function employeeStatus(employee: DemoEmployee): EmployeeStatus {
  return employee.endDate && employee.endDate <= today ? 'former' : 'active';
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('fr') ?? '')
    .join('');
}

export function DemoEmployeesPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [employees, setEmployees] = useState(demoEmployees);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<DemoEmployee | null>(null);
  const [error, setError] = useState('');

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    return employees
      .filter((employee) => {
        const matchesQuery =
          !query ||
          `${employee.fullName} ${employee.employeeNumber} ${employee.positionTitle ?? ''}`
            .toLocaleLowerCase('fr')
            .includes(query);
        return (
          matchesQuery && (statusFilter === 'all' || employeeStatus(employee) === statusFilter)
        );
      })
      .sort((first, second) => first.fullName.localeCompare(second.fullName, 'fr'));
  }, [employees, search, statusFilter]);

  const activeCount = employees.filter((employee) => employeeStatus(employee) === 'active').length;
  const formerCount = employees.length - activeCount;
  const newThisYear = employees.filter((employee) => employee.hireDate.startsWith('2026')).length;

  function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const employeeNumber = String(form.get('employeeNumber')).trim();
    const fullName = String(form.get('fullName')).trim();
    const hireDate = String(form.get('hireDate'));
    const endDate = String(form.get('endDate')) || null;

    if (
      employees.some(
        (employee) =>
          employee.employeeNumber.toLocaleLowerCase('fr') ===
          employeeNumber.toLocaleLowerCase('fr'),
      )
    ) {
      setError('Ce matricule est déjà utilisé dans cette organisation.');
      return;
    }
    if (endDate && endDate < hireDate) {
      setError('La date de fin doit être égale ou postérieure à la date d’embauche.');
      return;
    }

    const employee: DemoEmployee = {
      id: crypto.randomUUID(),
      organizationId,
      employeeNumber,
      fullName,
      positionTitle: String(form.get('positionTitle')).trim() || null,
      hireDate,
      endDate,
      createdAt: new Date().toISOString(),
    };
    setEmployees((current) => [employee, ...current]);
    setCreateOpen(false);
    setSelectedEmployee(employee);
    event.currentTarget.reset();
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link href={paths.payroll} className="hover:text-foreground inline-flex items-center gap-1">
          <ArrowLeft className="size-4" />
          Paie
        </Link>
        <span>/</span>
        <span>Salariés</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">
            REGISTRE DU PERSONNEL
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Salariés</h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Consultez les fiches du personnel et gérez les dates utiles à la préparation des paies.
          </p>
        </div>
        <Button
          onClick={() => {
            setError('');
            setCreateOpen(true);
          }}
          className="h-10 gap-2 px-4"
        >
          <Plus className="size-4" />
          Ajouter un salarié
        </Button>
      </header>

      <section
        aria-label="Résumé du personnel"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <SummaryCard
          label="Effectif inscrit"
          value={String(employees.length)}
          detail="Fiches de démonstration"
          icon={Users}
        />
        <SummaryCard
          label="En poste"
          value={String(activeCount)}
          detail="Sans date de fin échue"
          icon={CheckCircle2}
          tone="green"
        />
        <SummaryCard
          label="Embauchés en 2026"
          value={String(newThisYear)}
          detail="Selon la date d’embauche"
          icon={CalendarDays}
          tone="violet"
        />
        <SummaryCard
          label="Sortis des effectifs"
          value={String(formerCount)}
          detail="Date de fin renseignée"
          icon={Clock3}
          tone="amber"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Registre des salariés</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Matricule, poste, embauche et situation actuelle.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filteredEmployees.length} résultat{filteredEmployees.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="border-border bg-muted/20 flex flex-col gap-3 border-b p-4 sm:flex-row">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">Rechercher un salarié</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nom, matricule ou poste"
              className={`${inputClass} mt-0 pl-9`}
            />
          </label>
          <label className="sr-only" htmlFor="employee-status">
            Situation
          </label>
          <select
            id="employee-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
            className="border-border bg-background h-10 min-w-44 rounded-lg border px-3 text-sm"
          >
            <option value="all">Tous les salariés</option>
            <option value="active">En poste</option>
            <option value="former">Sortis des effectifs</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Salarié</th>
                <th className="px-4 py-3 font-medium">Matricule</th>
                <th className="px-4 py-3 font-medium">Poste</th>
                <th className="px-4 py-3 font-medium">Date d’embauche</th>
                <th className="px-4 py-3 font-medium">Situation</th>
                <th className="px-5 py-3 font-medium">Fiche</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filteredEmployees.map((employee) => (
                <EmployeeRow
                  key={employee.id}
                  employee={employee}
                  onOpen={() => setSelectedEmployee(employee)}
                />
              ))}
              {!filteredEmployees.length && (
                <tr>
                  <td colSpan={6} className="text-muted-foreground px-5 py-14 text-center text-sm">
                    Aucun salarié ne correspond à ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs">
          <UserRound className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Les fiches affichées sont fictives. Les ajouts restent dans l’état local de la
            démonstration et ne sont pas enregistrés dans une base de données.
          </p>
        </div>
      </section>

      <div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 shadow-sm">
        <p className="text-muted-foreground text-sm">
          Les salariés en poste peuvent être repris dans les prochains brouillons de paie.
        </p>
        <Link
          href={paths.payroll}
          className="text-primary inline-flex items-center gap-2 text-sm font-medium hover:underline"
        >
          Voir les lots de paie
          <ArrowRight className="size-4" />
        </Link>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Ajouter un salarié</DialogTitle>
            <DialogDescription>
              Renseignez les champs du registre du personnel. Les données saisies restent dans cette
              démonstration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addEmployee} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Matricule
                <input
                  name="employeeNumber"
                  required
                  maxLength={30}
                  pattern="[A-Za-z0-9._-]{1,30}"
                  placeholder="EMP-010"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium">
                Nom complet
                <input
                  name="fullName"
                  required
                  minLength={2}
                  maxLength={200}
                  placeholder="Nom et prénom"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Intitulé du poste{' '}
                <span className="text-muted-foreground font-normal">(facultatif)</span>
                <input
                  name="positionTitle"
                  maxLength={150}
                  placeholder="Ex. Assistante comptable"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium">
                Date d’embauche
                <input
                  name="hireDate"
                  required
                  type="date"
                  defaultValue="2026-11-01"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium">
                Date de fin <span className="text-muted-foreground font-normal">(facultatif)</span>
                <input name="endDate" type="date" className={inputClass} />
              </label>
            </div>
            {error && (
              <p
                role="alert"
                className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm"
              >
                {error}
              </p>
            )}
            <p className="bg-muted/50 text-muted-foreground rounded-lg p-3 text-xs">
              Le matricule doit être unique dans l’organisation. La date de fin ne peut pas précéder
              la date d’embauche.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="gap-2">
                <Plus className="size-4" />
                Créer la fiche
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selectedEmployee !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEmployee(null);
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-lg">
          {selectedEmployee && (
            <EmployeeDetail employee={selectedEmployee} onClose={() => setSelectedEmployee(null)} />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function EmployeeRow({ employee, onOpen }: { employee: DemoEmployee; onOpen: () => void }) {
  const status = employeeStatus(employee);
  return (
    <tr className="hover:bg-muted/25 transition-colors">
      <td className="px-5 py-3.5">
        <button type="button" onClick={onOpen} className="flex items-center gap-3 text-left">
          <span className="bg-primary/10 text-primary inline-flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
            {initials(employee.fullName)}
          </span>
          <span>
            <span className="hover:text-primary block font-medium">{employee.fullName}</span>
            <span className="text-muted-foreground mt-0.5 block text-xs">
              Ajouté le {readableDate(employee.createdAt.slice(0, 10))}
            </span>
          </span>
        </button>
      </td>
      <td className="text-muted-foreground px-4 py-4 font-mono text-xs">
        {employee.employeeNumber}
      </td>
      <td className="px-4 py-4">
        {employee.positionTitle ?? <span className="text-muted-foreground">Non renseigné</span>}
      </td>
      <td className="px-4 py-4 tabular-nums">{readableDate(employee.hireDate)}</td>
      <td className="px-4 py-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${status === 'active' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}
        >
          {status === 'active' ? <CheckCircle2 className="size-3.5" /> : <X className="size-3.5" />}
          {status === 'active' ? 'En poste' : 'Sorti'}
        </span>
      </td>
      <td className="px-5 py-4">
        <button type="button" onClick={onOpen} className="text-primary font-medium hover:underline">
          Voir la fiche
        </button>
      </td>
    </tr>
  );
}

function EmployeeDetail({ employee, onClose }: { employee: DemoEmployee; onClose: () => void }) {
  const active = employeeStatus(employee) === 'active';
  return (
    <>
      <DialogHeader>
        <DialogTitle>{employee.fullName}</DialogTitle>
        <DialogDescription>Fiche salarié · matricule {employee.employeeNumber}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <DetailField
          icon={BriefcaseBusiness}
          label="Poste"
          value={employee.positionTitle ?? 'Non renseigné'}
        />
        <DetailField
          icon={CheckCircle2}
          label="Situation"
          value={active ? 'En poste' : 'Sorti des effectifs'}
        />
        <DetailField
          icon={CalendarDays}
          label="Date d’embauche"
          value={readableDate(employee.hireDate)}
        />
        <DetailField
          icon={CalendarDays}
          label="Date de fin"
          value={employee.endDate ? readableDate(employee.endDate) : 'Non renseignée'}
        />
      </div>
      <p className="bg-muted/50 text-muted-foreground rounded-lg p-3 text-xs">
        Cette fiche ne contient que les informations prévues dans le dictionnaire de données pour
        l’aperçu du registre.
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      </DialogFooter>
    </>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Users;
  tone?: 'blue' | 'green' | 'amber' | 'violet';
}) {
  const colors = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  };
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${colors[tone]}`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}

function DetailField({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Users;
}) {
  return (
    <div className="border-border rounded-xl border p-4">
      <div className="text-muted-foreground flex items-center gap-2">
        <Icon className="size-4" />
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}
