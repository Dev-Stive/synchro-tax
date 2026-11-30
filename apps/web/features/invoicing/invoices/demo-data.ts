export type DemoInvoiceLine = {
  catalogItemId?: string | null;
  position: number;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
  net: number;
  tax: number;
};

export type DemoInvoicePayment = {
  id: string;
  amount: number;
  appliedAmount: number;
  paidOn: string;
  method: 'cash' | 'bank_transfer' | 'mobile_money' | 'other';
  status: 'pending_confirmation' | 'confirmed' | 'failed' | 'reversed';
  note?: string;
};

export type DemoCreditApplication = {
  number: string;
  amountApplied: number;
  appliedAt: string;
};

export type DemoInvoice = {
  id: string;
  docType: 'invoice' | 'credit_note';
  number: string | null;
  status: 'draft' | 'issued' | 'cancelled';
  party: string;
  partyEmail: string;
  partyPhone?: string;
  partyAddress?: string;
  partyTaxId?: string;
  issueDate: string;
  dueDate: string | null;
  currency: 'XAF';
  subtotal: number;
  taxTotal: number;
  total: number;
  lines: DemoInvoiceLine[];
  payments: DemoInvoicePayment[];
  creditedInvoiceId?: string;
  creditedInvoiceNumber?: string;
  appliedCredits: DemoCreditApplication[];
  notes?: string;
};

export const DEMO_TODAY = '2026-11-17';

const DEMO_INVOICES_STORAGE_KEY = 'synchro-tax:demo-invoices:v1';

export const demoInvoices: DemoInvoice[] = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    docType: 'invoice',
    number: 'FAC-2026-0084',
    status: 'issued',
    party: 'ETS Mboa Services',
    partyEmail: 'compta@mboa-services.cm',
    issueDate: '2026-11-02',
    dueDate: '2026-11-16',
    currency: 'XAF',
    subtotal: 407500,
    taxTotal: 77500,
    total: 485000,
    lines: [
      {
        position: 1,
        description: 'Accompagnement comptable — octobre',
        quantity: 1,
        unitPrice: 250000,
        discount: 0,
        taxRate: 19,
        net: 250000,
        tax: 47500,
      },
      {
        position: 2,
        description: 'Conseil fiscal et déclaratif',
        quantity: 1,
        unitPrice: 157500,
        discount: 0,
        taxRate: 19.05,
        net: 157500,
        tax: 30000,
      },
    ],
    payments: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        amount: 485000,
        appliedAmount: 485000,
        paidOn: '2026-11-14',
        method: 'mobile_money',
        status: 'confirmed',
        note: 'Règlement intégral reçu.',
      },
    ],
    appliedCredits: [],
  },
  {
    id: '30000000-0000-4000-8000-000000000002',
    docType: 'invoice',
    number: 'FAC-2026-0083',
    status: 'issued',
    party: 'Cabinet Nguema & Associés',
    partyEmail: 'finance@nguema-associes.cm',
    issueDate: '2026-11-05',
    dueDate: '2026-11-30',
    currency: 'XAF',
    subtotal: 1000000,
    taxTotal: 200000,
    total: 1200000,
    lines: [
      {
        position: 1,
        description: 'Mission de conseil en gestion',
        quantity: 4,
        unitPrice: 200000,
        discount: 0,
        taxRate: 20,
        net: 800000,
        tax: 160000,
      },
      {
        position: 2,
        description: 'Atelier de formation équipe finance',
        quantity: 1,
        unitPrice: 200000,
        discount: 0,
        taxRate: 20,
        net: 200000,
        tax: 40000,
      },
    ],
    payments: [
      {
        id: '40000000-0000-4000-8000-000000000002',
        amount: 500000,
        appliedAmount: 500000,
        paidOn: '2026-11-12',
        method: 'bank_transfer',
        status: 'confirmed',
      },
      {
        id: '40000000-0000-4000-8000-000000000003',
        amount: 100000,
        appliedAmount: 100000,
        paidOn: '2026-11-16',
        method: 'mobile_money',
        status: 'pending_confirmation',
        note: 'En attente de confirmation.',
      },
    ],
    appliedCredits: [],
  },
  {
    id: '30000000-0000-4000-8000-000000000003',
    docType: 'invoice',
    number: 'FAC-2026-0076',
    status: 'issued',
    party: 'Société BatiPlus Cameroun',
    partyEmail: 'achats@batiplus.cm',
    issueDate: '2026-10-01',
    dueDate: '2026-10-31',
    currency: 'XAF',
    subtotal: 508333,
    taxTotal: 101667,
    total: 610000,
    lines: [
      {
        position: 1,
        description: 'Prestations administratives — septembre',
        quantity: 1,
        unitPrice: 508333,
        discount: 0,
        taxRate: 20,
        net: 508333,
        tax: 101667,
      },
    ],
    payments: [],
    appliedCredits: [],
  },
  {
    id: '30000000-0000-4000-8000-000000000004',
    docType: 'invoice',
    number: null,
    status: 'draft',
    party: 'Pharmacie du Marché Central',
    partyEmail: 'gestion@pharmacie-marche.cm',
    issueDate: '2026-11-17',
    dueDate: null,
    currency: 'XAF',
    subtotal: 125000,
    taxTotal: 25000,
    total: 150000,
    lines: [
      {
        position: 1,
        description: 'Appui à la gestion des stocks',
        quantity: 1,
        unitPrice: 125000,
        discount: 0,
        taxRate: 20,
        net: 125000,
        tax: 25000,
      },
    ],
    payments: [],
    appliedCredits: [],
    notes: 'Brouillon non encore émis.',
  },
  {
    id: '30000000-0000-4000-8000-000000000005',
    docType: 'invoice',
    number: 'FAC-2026-0072',
    status: 'issued',
    party: 'Imprimerie du Littoral',
    partyEmail: 'facturation@imprimerie-littoral.cm',
    issueDate: '2026-09-22',
    dueDate: '2026-10-22',
    currency: 'XAF',
    subtotal: 250000,
    taxTotal: 50000,
    total: 300000,
    lines: [
      {
        position: 1,
        description: 'Impression supports institutionnels',
        quantity: 1,
        unitPrice: 250000,
        discount: 0,
        taxRate: 20,
        net: 250000,
        tax: 50000,
      },
    ],
    payments: [
      {
        id: '40000000-0000-4000-8000-000000000004',
        amount: 250000,
        appliedAmount: 250000,
        paidOn: '2026-10-15',
        method: 'bank_transfer',
        status: 'confirmed',
      },
    ],
    appliedCredits: [{ number: 'AV-2026-0012', amountApplied: 50000, appliedAt: '2026-10-17' }],
  },
  {
    id: '30000000-0000-4000-8000-000000000006',
    docType: 'credit_note',
    number: 'AV-2026-0012',
    status: 'issued',
    party: 'Imprimerie du Littoral',
    partyEmail: 'facturation@imprimerie-littoral.cm',
    issueDate: '2026-10-16',
    dueDate: null,
    currency: 'XAF',
    subtotal: 41667,
    taxTotal: 8333,
    total: 50000,
    lines: [
      {
        position: 1,
        description: 'Ajustement sur la prestation d’impression',
        quantity: 1,
        unitPrice: 41667,
        discount: 0,
        taxRate: 20,
        net: 41667,
        tax: 8333,
      },
    ],
    payments: [],
    appliedCredits: [],
    creditedInvoiceId: '30000000-0000-4000-8000-000000000005',
    creditedInvoiceNumber: 'FAC-2026-0072',
  },
];

export function getStoredDemoInvoices(): DemoInvoice[] {
  if (typeof window === 'undefined') return [];

  try {
    const stored = window.localStorage.getItem(DEMO_INVOICES_STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(isDemoInvoice);
  } catch {
    return [];
  }
}

export function getAllDemoInvoices(): DemoInvoice[] {
  const invoices = new Map(demoInvoices.map((invoice) => [invoice.id, invoice]));
  for (const invoice of getStoredDemoInvoices()) invoices.set(invoice.id, invoice);
  return [...invoices.values()];
}

export function saveDemoInvoice(invoice: DemoInvoice): void {
  if (typeof window === 'undefined')
    throw new Error('La démo doit être enregistrée depuis un navigateur.');

  const invoices = getStoredDemoInvoices().filter((item) => item.id !== invoice.id);
  window.localStorage.setItem(DEMO_INVOICES_STORAGE_KEY, JSON.stringify([...invoices, invoice]));
}

export function nextDemoInvoiceNumber(year = DEMO_TODAY.slice(0, 4)): string {
  const prefix = `FAC-${year}-`;
  const highestNumber = getAllDemoInvoices().reduce((highest, invoice) => {
    if (!invoice.number?.startsWith(prefix)) return highest;
    const sequence = Number(invoice.number.slice(prefix.length));
    return Number.isFinite(sequence) ? Math.max(highest, sequence) : highest;
  }, 0);

  return `${prefix}${String(highestNumber + 1).padStart(4, '0')}`;
}

function isDemoInvoice(value: unknown): value is DemoInvoice {
  if (typeof value !== 'object' || value === null) return false;
  const invoice = value as Partial<DemoInvoice>;
  return (
    typeof invoice.id === 'string' &&
    invoice.docType === 'invoice' &&
    (invoice.status === 'draft' || invoice.status === 'issued' || invoice.status === 'cancelled') &&
    typeof invoice.party === 'string' &&
    typeof invoice.total === 'number' &&
    Array.isArray(invoice.lines)
  );
}

export function getInvoiceBalance(invoice: DemoInvoice): number {
  if (
    invoice.docType === 'credit_note' ||
    invoice.status === 'draft' ||
    invoice.status === 'cancelled'
  )
    return invoice.total;
  const confirmedPayments = invoice.payments
    .filter((payment) => payment.status === 'confirmed')
    .reduce((sum, payment) => sum + payment.appliedAmount, 0);
  const appliedCredits = invoice.appliedCredits.reduce(
    (sum, credit) => sum + credit.amountApplied,
    0,
  );
  return Math.max(0, invoice.total - confirmedPayments - appliedCredits);
}

export function getInvoiceDisplayStatus(
  invoice: DemoInvoice,
): 'draft' | 'cancelled' | 'credit-note' | 'paid' | 'partial' | 'overdue' | 'issued' {
  if (invoice.status === 'draft') return 'draft';
  if (invoice.status === 'cancelled') return 'cancelled';
  if (invoice.docType === 'credit_note') return 'credit-note';
  const balance = getInvoiceBalance(invoice);
  if (balance === 0) return 'paid';
  const settled = invoice.total - balance;
  if (settled > 0) return 'partial';
  if (invoice.dueDate && invoice.dueDate < DEMO_TODAY) return 'overdue';
  return 'issued';
}

export function formatInvoiceMoney(amount: number, currency = 'XAF'): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}
