'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import {
  AlertCircle,
  ArrowLeft,
  FilePlus2,
  PackageSearch,
  Plus,
  Search,
  Trash2,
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
import { Link, useRouter } from '@/i18n/navigation';
import {
  DEMO_TODAY,
  nextDemoInvoiceNumber,
  saveDemoInvoice,
  type DemoInvoice,
} from '@/features/invoicing/invoices/demo-data';
import { demoCatalogItems, type DemoCatalogItem } from '@/features/marketplace/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type InvoiceDraftLine = {
  id: string;
  catalogItemId: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number | null;
};

type CatalogKind = DemoCatalogItem['kind'];

const inputClassName =
  'mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';

const copy = {
  fr: {
    invoices: 'Factures',
    newInvoice: 'Nouvelle facture',
    sales: 'VENTES ET RÈGLEMENTS',
    createInvoice: 'Créer une facture',
    intro:
      'Renseigne le client et les prestations. Les données restent dans ce navigateur pour cette démonstration.',
    client: 'Client',
    clientInfo: 'Coordonnées à afficher sur le document.',
    clientName: 'Nom du client',
    email: 'Adresse e-mail',
    phone: 'Téléphone',
    address: 'Adresse de facturation',
    taxId: 'Identifiant fiscal du client',
    optional: 'facultatif',
    clientPlaceholder: 'Ex. Entreprise cliente',
    taxIdPlaceholder: 'À renseigner si applicable',
    cityPlaceholder: 'Ville, quartier, rue',
    items: 'Articles et prestations',
    itemsIntro:
      'Ajoute chaque ligne depuis le catalogue ou saisis-la manuellement. Les lignes peuvent mélanger les deux modes.',
    fromCatalog: 'Choisir dans le catalogue',
    manualEntry: 'Saisie manuelle',
    line: 'Ligne',
    fromCatalogueBadge: 'Catalogue',
    manualBadge: 'Manuelle',
    description: 'Description',
    descriptionPlaceholder: 'Décris l’article ou la prestation',
    quantity: 'Quantité',
    unitPrice: 'Prix unitaire',
    taxRate: 'Taxe (%)',
    removeLine: 'Supprimer la ligne',
    addLine: 'Ligne ajoutée',
    lineTotal: 'Montant TTC de la ligne',
    lineNet: 'Montant HT de la ligne',
    taxMissing: 'Taux absent du catalogue. Renseigne-le, ou saisis 0 si aucune taxe ne s’applique.',
    taxManual:
      'Saisis le taux applicable. La valeur 0 doit être saisie explicitement si aucune taxe ne s’applique.',
    catalogTaxUnknown: 'Taux à renseigner',
    taxNotSet: 'Taux de taxe à renseigner',
    taxHelp:
      'Les taux affichés par le catalogue sont des données de démonstration. Vérifie les règles applicables avant tout usage réel.',
    subtotal: 'Sous-total HT',
    taxes: 'Taxes renseignées',
    taxesEstimated: 'Taxes indicatives',
    total: 'Total à payer',
    provisional: 'Total provisoire',
    incompleteRates: (count: number) =>
      `${count} ligne${count > 1 ? 's' : ''} sans taux de taxe. Le total TTC sera complet quand tu auras renseigné chaque taux.`,
    catalogTitle: 'Choisir un article ou une prestation',
    catalogDescription:
      'La sélection ajoute une ligne et reprend son prix, son unité et son taux connu.',
    products: 'Articles',
    services: 'Prestations',
    searchCatalog: 'Rechercher par nom, référence ou description…',
    active: 'Actif',
    inactive: 'Inactif',
    activateToUse: 'Active cet élément dans le catalogue pour l’ajouter à une facture.',
    noCatalogResults: 'Aucun élément ne correspond à cette recherche.',
    noActiveCatalog: 'Aucun élément actif dans cette catégorie.',
    startFirstLine: 'Choisis comment ajouter ta première ligne.',
    catalogPrice: 'Prix catalogue',
    unit: 'Unité',
    dates: 'Dates et note',
    datesInfo: 'Le numéro est attribué à l’émission. Un brouillon reste sans numéro.',
    issueDate: 'Date d’émission',
    dueDate: 'Date d’échéance',
    invoiceNote: 'Note sur la facture',
    notePlaceholder: 'Conditions ou précision destinée au client',
    cancel: 'Annuler',
    saveDraft: 'Enregistrer le brouillon',
    saving: 'Enregistrement…',
    create: 'Créer la facture',
    addAtLeastOne: 'Ajoute au moins une ligne avec une description.',
    requireTax: 'Renseigne le taux de taxe de chaque ligne. Saisis 0 si aucune taxe ne s’applique.',
    storageError:
      'Impossible d’enregistrer cette démo dans le navigateur. Vérifie les réglages de stockage puis réessaie.',
    demoNote: 'Facture et coordonnées fictives · aucune transmission ni comptabilisation réelle',
    sample: 'Ex. Entreprise cliente',
    dueDateDefault: '2026-12-17',
    xaf: 'XAF',
  },
  en: {
    invoices: 'Invoices',
    newInvoice: 'New invoice',
    sales: 'SALES & PAYMENTS',
    createInvoice: 'Create an invoice',
    intro: 'Enter the customer and invoice items. This demo keeps data in this browser.',
    client: 'Customer',
    clientInfo: 'Contact details to show on the invoice.',
    clientName: 'Customer name',
    email: 'Email address',
    phone: 'Phone',
    address: 'Billing address',
    taxId: 'Customer tax ID',
    optional: 'optional',
    clientPlaceholder: 'e.g. Customer company',
    taxIdPlaceholder: 'Enter if applicable',
    cityPlaceholder: 'City, district, street',
    items: 'Items and services',
    itemsIntro:
      'Add each line from your catalog or enter it manually. You can mix both methods on one invoice.',
    fromCatalog: 'Choose from catalog',
    manualEntry: 'Enter manually',
    line: 'Line',
    fromCatalogueBadge: 'Catalog',
    manualBadge: 'Manual',
    description: 'Description',
    descriptionPlaceholder: 'Describe the item or service',
    quantity: 'Quantity',
    unitPrice: 'Unit price',
    taxRate: 'Tax (%)',
    removeLine: 'Remove line',
    addLine: 'Line added',
    lineTotal: 'Line total incl. tax',
    lineNet: 'Line subtotal',
    taxMissing: 'No tax rate is set in the catalog. Enter one, or enter 0 if no tax applies.',
    taxManual: 'Enter the applicable rate. Enter 0 explicitly if no tax applies.',
    catalogTaxUnknown: 'Tax rate needed',
    taxNotSet: 'Tax rate needed',
    taxHelp: 'Catalog tax rates are demo data. Check the applicable rules before real use.',
    subtotal: 'Subtotal before tax',
    taxes: 'Entered taxes',
    taxesEstimated: 'Indicative taxes',
    total: 'Amount due',
    provisional: 'Provisional total',
    incompleteRates: (count: number) =>
      `${count} line${count > 1 ? 's' : ''} missing a tax rate. The total including tax will be complete after each rate is entered.`,
    catalogTitle: 'Choose an item or service',
    catalogDescription:
      'Selecting an entry adds a line and fills its price, unit, and any known tax rate.',
    products: 'Items',
    services: 'Services',
    searchCatalog: 'Search by name, reference, or description…',
    active: 'Active',
    inactive: 'Inactive',
    activateToUse: 'Activate this catalog entry before adding it to an invoice.',
    noCatalogResults: 'No catalog entries match this search.',
    noActiveCatalog: 'No active entries in this category.',
    startFirstLine: 'Choose how to add your first line.',
    catalogPrice: 'Catalog price',
    unit: 'Unit',
    dates: 'Dates and note',
    datesInfo: 'The invoice number is assigned when issued. Drafts do not have a number.',
    issueDate: 'Issue date',
    dueDate: 'Due date',
    invoiceNote: 'Invoice note',
    notePlaceholder: 'Terms or a note for the customer',
    cancel: 'Cancel',
    saveDraft: 'Save draft',
    saving: 'Saving…',
    create: 'Create invoice',
    addAtLeastOne: 'Add at least one line with a description.',
    requireTax: 'Enter a tax rate for every line. Enter 0 if no tax applies.',
    storageError:
      'Could not save this demo in the browser. Check your storage settings and try again.',
    demoNote: 'Fictional invoice and contact details · no real submission or accounting entry',
    sample: 'e.g. Customer company',
    dueDateDefault: '2026-12-17',
    xaf: 'XAF',
  },
} as const;

function makeBlankLine(): InvoiceDraftLine {
  return {
    id: crypto.randomUUID(),
    catalogItemId: null,
    description: '',
    quantity: 1,
    unitPrice: 0,
    taxRate: null,
  };
}

function calculateLine(line: InvoiceDraftLine) {
  const net = Math.round(Math.max(0, line.quantity) * Math.max(0, line.unitPrice));
  const tax = line.taxRate === null ? 0 : Math.round((net * Math.max(0, line.taxRate)) / 100);
  return { ...line, net, tax };
}

export function InvoiceCreateForm({ organizationId }: { organizationId: string }) {
  const locale = useLocale();
  const t = locale.startsWith('en') ? copy.en : copy.fr;
  const numberLocale = locale.startsWith('en') ? 'en-US' : 'fr-FR';
  const money = (amount: number) =>
    `${new Intl.NumberFormat(numberLocale).format(amount)} ${t.xaf}`;
  const router = useRouter();
  const paths = orgPaths(organizationId);
  const [party, setParty] = useState('');
  const [partyEmail, setPartyEmail] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyAddress, setPartyAddress] = useState('');
  const [partyTaxId, setPartyTaxId] = useState('');
  const [issueDate, setIssueDate] = useState(DEMO_TODAY);
  const [dueDate, setDueDate] = useState<string>(t.dueDateDefault);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<InvoiceDraftLine[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogKind, setCatalogKind] = useState<CatalogKind>('product');
  const [catalogSearch, setCatalogSearch] = useState('');

  const calculatedLines = lines.map(calculateLine);
  const subtotal = calculatedLines.reduce((sum, line) => sum + line.net, 0);
  const taxTotal = calculatedLines.reduce((sum, line) => sum + line.tax, 0);
  const incompleteTaxCount = calculatedLines.filter(
    (line) => line.description.trim() && line.taxRate === null,
  ).length;
  const total = subtotal + taxTotal;
  const matchingCatalogItems = useMemo(() => {
    const query = catalogSearch.trim().toLocaleLowerCase(locale);
    return demoCatalogItems
      .filter((item) => item.kind === catalogKind)
      .filter(
        (item) =>
          !query ||
          `${item.name} ${item.sku} ${item.description}`.toLocaleLowerCase(locale).includes(query),
      );
  }, [catalogKind, catalogSearch, locale]);

  function updateLine(id: string, updates: Partial<InvoiceDraftLine>) {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...updates } : line)));
  }

  function openCatalog(kind: CatalogKind) {
    setCatalogKind(kind);
    setCatalogSearch('');
    setCatalogOpen(true);
  }

  function addCatalogItem(item: DemoCatalogItem) {
    if (!item.isActive) return;
    setLines((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        catalogItemId: item.id,
        description: item.name,
        quantity: 1,
        unitPrice: item.unitPrice,
        taxRate: item.defaultTaxRatePercent,
      },
    ]);
    setCatalogOpen(false);
    setErrorMessage('');
  }

  function addManualLine() {
    setLines((current) => [...current, makeBlankLine()]);
    setErrorMessage('');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status: DemoInvoice['status'] = submitter?.value === 'draft' ? 'draft' : 'issued';
    const cleanLines = calculatedLines.filter((line) => line.description.trim());
    if (cleanLines.length === 0) {
      setErrorMessage(t.addAtLeastOne);
      return;
    }
    if (cleanLines.some((line) => line.taxRate === null)) {
      setErrorMessage(t.requireTax);
      return;
    }

    setSaving(true);
    const id = crypto.randomUUID();
    const invoice: DemoInvoice = {
      id,
      docType: 'invoice',
      number: status === 'issued' ? nextDemoInvoiceNumber(issueDate.slice(0, 4)) : null,
      status,
      party: party.trim(),
      partyEmail: partyEmail.trim(),
      partyPhone: partyPhone.trim() || undefined,
      partyAddress: partyAddress.trim() || undefined,
      partyTaxId: partyTaxId.trim() || undefined,
      issueDate,
      dueDate: dueDate || null,
      currency: 'XAF',
      subtotal,
      taxTotal,
      total,
      lines: cleanLines.map(({ id: _id, taxRate, ...line }, index) => ({
        ...line,
        taxRate: taxRate!,
        position: index + 1,
        discount: 0,
      })),
      payments: [],
      appliedCredits: [],
      notes: notes.trim() || undefined,
    };

    try {
      saveDemoInvoice(invoice);
      router.push(paths.invoiceDetail(id));
    } catch {
      setSaving(false);
      setErrorMessage(t.storageError);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.invoices}
          className="hover:text-foreground inline-flex items-center gap-1 transition"
        >
          <ArrowLeft className="size-4" /> {t.invoices}
        </Link>
        <span>/</span>
        <span>{t.newInvoice}</span>
      </div>

      <header>
        <p className="text-primary text-sm font-medium">{t.sales}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          {t.createInvoice}
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl text-sm">{t.intro}</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <h2 className="font-semibold">{t.client}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{t.clientInfo}</p>
          </div>
          <div className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2">
            <label className="text-sm font-medium sm:col-span-2">
              {t.clientName} <span className="text-destructive">*</span>
              <input
                required
                autoComplete="organization"
                value={party}
                onChange={(event) => setParty(event.target.value)}
                className={inputClassName}
                placeholder={t.clientPlaceholder}
              />
            </label>
            <label className="text-sm font-medium">
              {t.email}
              <input
                type="email"
                autoComplete="email"
                value={partyEmail}
                onChange={(event) => setPartyEmail(event.target.value)}
                className={inputClassName}
                placeholder="finance@company.com"
              />
            </label>
            <label className="text-sm font-medium">
              {t.phone}
              <input
                type="tel"
                autoComplete="tel"
                value={partyPhone}
                onChange={(event) => setPartyPhone(event.target.value)}
                className={inputClassName}
                placeholder="+237 …"
              />
            </label>
            <label className="text-sm font-medium">
              {t.address}
              <input
                autoComplete="street-address"
                value={partyAddress}
                onChange={(event) => setPartyAddress(event.target.value)}
                className={inputClassName}
                placeholder={t.cityPlaceholder}
              />
            </label>
            <label className="text-sm font-medium">
              {t.taxId} <span className="text-muted-foreground font-normal">({t.optional})</span>
              <input
                value={partyTaxId}
                onChange={(event) => setPartyTaxId(event.target.value)}
                className={inputClassName}
                placeholder={t.taxIdPlaceholder}
              />
            </label>
          </div>
        </section>

        <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
          <div className="border-border flex flex-wrap items-start justify-between gap-4 border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">{t.items}</h2>
              <p className="text-muted-foreground mt-1 max-w-2xl text-sm">{t.itemsIntro}</p>
            </div>
            <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => openCatalog('product')}
                className="h-10 justify-center gap-2"
              >
                <PackageSearch className="size-4" />
                {t.fromCatalog}
              </Button>
              <Button type="button" onClick={addManualLine} className="h-10 justify-center gap-2">
                <Plus className="size-4" />
                {t.manualEntry}
              </Button>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {lines.length === 0 && (
              <div className="border-border rounded-lg border border-dashed px-5 py-8 text-center">
                <PackageSearch className="text-muted-foreground mx-auto size-7" />
                <p className="mt-3 text-sm font-medium">{t.startFirstLine}</p>
                <p className="text-muted-foreground mt-1 text-xs">{t.itemsIntro}</p>
              </div>
            )}
            {lines.map((line, index) => {
              const calculated = calculatedLines[index];
              const catalogItem = line.catalogItemId
                ? demoCatalogItems.find((item) => item.id === line.catalogItemId)
                : null;
              return (
                <fieldset
                  key={line.id}
                  className="border-border bg-background/40 grid gap-3 rounded-lg border p-4 sm:grid-cols-[minmax(0,1.6fr)_100px_minmax(130px,1fr)_120px_auto] sm:items-end"
                >
                  <legend className="text-muted-foreground px-1 text-xs font-medium">
                    {t.line} {index + 1} · {catalogItem ? t.fromCatalogueBadge : t.manualBadge}
                  </legend>
                  <label className="text-xs font-medium sm:col-span-2">
                    {t.description}
                    <input
                      required
                      value={line.description}
                      onChange={(event) =>
                        updateLine(line.id, {
                          description: event.target.value,
                          catalogItemId: null,
                        })
                      }
                      className={inputClassName}
                      placeholder={t.descriptionPlaceholder}
                    />
                    {catalogItem && (
                      <span className="text-primary mt-1 block text-[11px] font-normal">
                        {catalogItem.sku} · {catalogItem.unit} · {money(catalogItem.unitPrice)}
                      </span>
                    )}
                  </label>
                  <label className="text-xs font-medium">
                    {t.quantity}
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={line.quantity}
                      onChange={(event) =>
                        updateLine(line.id, { quantity: Number(event.target.value) })
                      }
                      className={inputClassName}
                    />
                  </label>
                  <label className="text-xs font-medium">
                    {t.unitPrice}
                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={line.unitPrice}
                      onChange={(event) =>
                        updateLine(line.id, { unitPrice: Number(event.target.value) })
                      }
                      className={inputClassName}
                    />
                  </label>
                  <label className="text-xs font-medium">
                    {t.taxRate}
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={line.taxRate ?? ''}
                      aria-invalid={line.taxRate === null}
                      aria-describedby={
                        line.taxRate === null ? `tax-warning-${line.id}` : undefined
                      }
                      onChange={(event) =>
                        updateLine(line.id, {
                          taxRate: event.target.value === '' ? null : Number(event.target.value),
                        })
                      }
                      className={`${inputClassName} ${line.taxRate === null ? 'border-amber-500/60 focus:border-amber-500' : ''}`}
                      placeholder="0"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setLines((current) => current.filter((item) => item.id !== line.id))
                    }
                    aria-label={`${t.removeLine} ${index + 1}`}
                    className="border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive inline-flex size-11 items-center justify-center rounded-lg border transition"
                  >
                    <Trash2 className="size-4" />
                  </button>
                  <p className="text-muted-foreground text-right text-xs sm:col-span-5">
                    {line.taxRate === null ? (
                      <>
                        {t.taxNotSet} · {t.lineNet} :{' '}
                        <span className="text-foreground font-semibold">
                          {money(calculated?.net ?? 0)}
                        </span>
                      </>
                    ) : (
                      <>
                        {t.lineTotal} :{' '}
                        <span className="text-foreground font-semibold">
                          {money((calculated?.net ?? 0) + (calculated?.tax ?? 0))}
                        </span>
                      </>
                    )}
                  </p>
                  {line.taxRate === null && (
                    <p
                      id={`tax-warning-${line.id}`}
                      className="flex items-start gap-2 rounded-md bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-800 sm:col-span-5 dark:text-amber-300"
                    >
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                      {catalogItem ? t.taxMissing : t.taxManual}
                    </p>
                  )}
                </fieldset>
              );
            })}
            <p className="text-muted-foreground text-xs">{t.taxHelp}</p>
          </div>
          <div className="border-border ml-auto max-w-sm space-y-2 border-t p-5">
            <Total label={t.subtotal} value={money(subtotal)} />
            <Total
              label={incompleteTaxCount > 0 ? t.taxes : t.taxesEstimated}
              value={money(taxTotal)}
            />
            {incompleteTaxCount > 0 && (
              <p
                role="status"
                className="rounded-lg bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
              >
                {t.incompleteRates(incompleteTaxCount)}
              </p>
            )}
            <div className="border-border border-t pt-3">
              <Total
                label={incompleteTaxCount > 0 ? t.provisional : t.total}
                value={money(total)}
                strong
              />
            </div>
          </div>
        </section>

        <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <h2 className="font-semibold">{t.dates}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{t.datesInfo}</p>
          </div>
          <div className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2">
            <label className="text-sm font-medium">
              {t.issueDate} <span className="text-destructive">*</span>
              <input
                required
                type="date"
                value={issueDate}
                onChange={(event) => setIssueDate(event.target.value)}
                className={inputClassName}
              />
            </label>
            <label className="text-sm font-medium">
              {t.dueDate}
              <input
                type="date"
                min={issueDate}
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={inputClassName}
              />
            </label>
            <label className="text-sm font-medium sm:col-span-2">
              {t.invoiceNote}{' '}
              <span className="text-muted-foreground font-normal">({t.optional})</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                maxLength={500}
                className="border-border bg-background focus:border-primary focus:ring-primary/15 mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition focus:ring-2"
                placeholder={t.notePlaceholder}
              />
            </label>
          </div>
        </section>

        {errorMessage && (
          <p
            role="alert"
            className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link
            href={paths.invoices}
            className="border-border bg-background hover:bg-accent inline-flex h-11 items-center justify-center rounded-lg border px-4 text-sm font-medium transition"
          >
            {t.cancel}
          </Link>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              value="draft"
              disabled={saving}
              className="border-border bg-background hover:bg-accent inline-flex h-11 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition disabled:opacity-60"
            >
              {t.saveDraft}
            </button>
            <button
              type="submit"
              value="issued"
              disabled={saving}
              className="bg-primary text-primary-foreground inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-60"
            >
              <FilePlus2 className="size-4" /> {saving ? t.saving : t.create}
            </button>
          </div>
        </div>
        <p className="text-muted-foreground text-center text-xs">{t.demoNote}</p>
      </form>

      <CatalogPicker
        open={catalogOpen}
        onOpenChange={setCatalogOpen}
        kind={catalogKind}
        onKindChange={(kind) => {
          setCatalogKind(kind);
          setCatalogSearch('');
        }}
        search={catalogSearch}
        onSearchChange={setCatalogSearch}
        items={matchingCatalogItems}
        locale={numberLocale}
        text={t}
        onSelect={addCatalogItem}
      />
    </main>
  );
}

type Copy = {
  [Key in keyof typeof copy.fr]: (typeof copy.fr)[Key] extends (...args: infer Args) => string
    ? (...args: Args) => string
    : string;
};

function CatalogPicker({
  open,
  onOpenChange,
  kind,
  onKindChange,
  search,
  onSearchChange,
  items,
  locale,
  text,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: CatalogKind;
  onKindChange: (kind: CatalogKind) => void;
  search: string;
  onSearchChange: (search: string) => void;
  items: DemoCatalogItem[];
  locale: string;
  text: Copy;
  onSelect: (item: DemoCatalogItem) => void;
}) {
  const activeCount = (itemKind: CatalogKind) =>
    demoCatalogItems.filter((item) => item.kind === itemKind && item.isActive).length;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{text.catalogTitle}</DialogTitle>
          <DialogDescription>{text.catalogDescription}</DialogDescription>
        </DialogHeader>
        <div
          role="group"
          aria-label={text.catalogTitle}
          className="bg-muted grid grid-cols-2 rounded-lg p-1"
        >
          {(['product', 'service'] as const).map((itemKind) => (
            <button
              key={itemKind}
              type="button"
              aria-pressed={kind === itemKind}
              onClick={() => onKindChange(itemKind)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${kind === itemKind ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {itemKind === 'product' ? text.products : text.services}
              <span className="text-muted-foreground ml-2 text-xs">{activeCount(itemKind)}</span>
            </button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">{text.searchCatalog}</span>
          <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <input
            autoFocus
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={text.searchCatalog}
            className="border-border bg-background focus:border-primary focus:ring-primary/15 h-11 w-full rounded-lg border pl-9 pr-3 text-sm outline-none focus:ring-2"
          />
        </label>
        <div className="max-h-[min(48vh,28rem)] space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <CatalogItemButton
              key={item.id}
              item={item}
              locale={locale}
              text={text}
              onSelect={onSelect}
            />
          ))}
          {items.length === 0 && (
            <p className="border-border text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
              {search ? text.noCatalogResults : text.noActiveCatalog}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {text.cancel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CatalogItemButton({
  item,
  locale,
  text,
  onSelect,
}: {
  item: DemoCatalogItem;
  locale: string;
  text: Copy;
  onSelect: (item: DemoCatalogItem) => void;
}) {
  const price = new Intl.NumberFormat(locale).format(item.unitPrice);
  return (
    <button
      type="button"
      disabled={!item.isActive}
      onClick={() => onSelect(item)}
      className="border-border hover:border-primary/50 hover:bg-accent/40 disabled:bg-muted/30 flex w-full flex-wrap items-center gap-3 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-65"
    >
      <span className="bg-primary/10 text-primary inline-flex size-10 shrink-0 items-center justify-center rounded-lg">
        <PackageSearch className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{item.name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] ${item.isActive ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}
          >
            {item.isActive ? text.active : text.inactive}
          </span>
        </span>
        <span className="text-muted-foreground mt-1 block text-xs">
          {item.sku} · {text.unit}: {item.unit}
        </span>
        {!item.isActive && (
          <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">
            {text.activateToUse}
          </span>
        )}
      </span>
      <span className="text-right">
        <span className="block text-sm font-semibold tabular-nums">{price} XAF</span>
        <span className="text-muted-foreground mt-1 block text-xs">
          {item.defaultTaxRatePercent === null
            ? text.catalogTaxUnknown
            : `${text.taxRate.replace(' (%)', '')} ${item.defaultTaxRatePercent}%`}
        </span>
      </span>
    </button>
  );
}

function Total({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-5 ${strong ? 'text-base font-semibold' : 'text-muted-foreground text-sm'}`}
    >
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
