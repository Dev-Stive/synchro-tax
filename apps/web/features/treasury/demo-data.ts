export type DemoFinancialAccount = {
  id: string;
  kind: 'bank' | 'cash' | 'mobile_money' | 'other';
  name: string;
  provider: string;
  maskedReference?: string;
  currency: 'XAF';
  openingBalance: number;
  openingDate: string;
};

export type DemoAccountTransaction = {
  id: string;
  accountId: string;
  date: string;
  amount: number;
  currency: 'XAF';
  description: string;
  externalId?: string;
  source: 'manual' | 'import' | 'api' | 'provider';
  matchStatus: 'unmatched' | 'matched' | 'ignored';
  accountingEntryId?: string;
  accountingEntryNumber?: string;
  importBatchId?: string;
};

export type DemoImportBatch = {
  id: string;
  reference: string;
  accountId: string;
  filename: string;
  createdAt: string;
  status: 'applied' | 'validated' | 'failed';
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  duplicateRows: number;
};

export const demoFinancialAccounts: DemoFinancialAccount[] = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    kind: 'bank',
    name: 'Compte courant professionnel',
    provider: 'Afriland First Bank',
    maskedReference: '•••• 4821',
    currency: 'XAF',
    openingBalance: 2500000,
    openingDate: '2024-02-01',
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    kind: 'mobile_money',
    name: 'Compte Mobile Money',
    provider: 'Orange Money',
    maskedReference: '•••• 9014',
    currency: 'XAF',
    openingBalance: 150000,
    openingDate: '2024-05-12',
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    kind: 'mobile_money',
    name: 'Compte Mobile Money secondaire',
    provider: 'MTN MoMo',
    maskedReference: '•••• 2158',
    currency: 'XAF',
    openingBalance: 80000,
    openingDate: '2025-01-08',
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    kind: 'cash',
    name: 'Caisse principale',
    provider: 'Caisse',
    currency: 'XAF',
    openingBalance: 300000,
    openingDate: '2024-01-01',
  },
];

export const demoImportBatches: DemoImportBatch[] = [
  {
    id: '80000000-0000-4000-8000-000000000001',
    reference: 'IMP-2026-0018',
    accountId: '70000000-0000-4000-8000-000000000001',
    filename: 'releve-afriland-novembre-2026.csv',
    createdAt: '2026-11-16T10:30:00+01:00',
    status: 'applied',
    totalRows: 7,
    acceptedRows: 5,
    rejectedRows: 1,
    duplicateRows: 1,
  },
  {
    id: '80000000-0000-4000-8000-000000000002',
    reference: 'IMP-2026-0017',
    accountId: '70000000-0000-4000-8000-000000000002',
    filename: 'orange-money-2026-11.csv',
    createdAt: '2026-11-14T08:15:00+01:00',
    status: 'validated',
    totalRows: 3,
    acceptedRows: 3,
    rejectedRows: 0,
    duplicateRows: 0,
  },
];

export const demoAccountTransactions: DemoAccountTransaction[] = [
  {
    id: '90000000-0000-4000-8000-000000000001',
    accountId: '70000000-0000-4000-8000-000000000001',
    date: '2026-11-16',
    amount: 1450000,
    currency: 'XAF',
    description: 'Virement reçu — Groupe Akwa Distribution',
    externalId: 'AFB-TRX-839105',
    source: 'import',
    matchStatus: 'matched',
    accountingEntryId: '50000000-0000-4000-8000-000000000001',
    accountingEntryNumber: 'TRX-2026-1048',
    importBatchId: '80000000-0000-4000-8000-000000000001',
  },
  {
    id: '90000000-0000-4000-8000-000000000002',
    accountId: '70000000-0000-4000-8000-000000000001',
    date: '2026-11-15',
    amount: -620000,
    currency: 'XAF',
    description: 'Paiement fournisseur — équipement informatique',
    externalId: 'AFB-TRX-839022',
    source: 'import',
    matchStatus: 'unmatched',
    importBatchId: '80000000-0000-4000-8000-000000000001',
  },
  {
    id: '90000000-0000-4000-8000-000000000003',
    accountId: '70000000-0000-4000-8000-000000000001',
    date: '2026-11-14',
    amount: 485000,
    currency: 'XAF',
    description: 'Virement reçu — ETS Mboa Services',
    externalId: 'AFB-TRX-838814',
    source: 'provider',
    matchStatus: 'matched',
    accountingEntryId: '50000000-0000-4000-8000-000000000005',
    accountingEntryNumber: 'TRX-2026-1044',
  },
  {
    id: '90000000-0000-4000-8000-000000000004',
    accountId: '70000000-0000-4000-8000-000000000001',
    date: '2026-11-12',
    amount: -350000,
    currency: 'XAF',
    description: 'Loyer des bureaux — novembre',
    externalId: 'AFB-TRX-838511',
    source: 'import',
    matchStatus: 'matched',
    accountingEntryId: '50000000-0000-4000-8000-000000000004',
    accountingEntryNumber: 'TRX-2026-1045',
    importBatchId: '80000000-0000-4000-8000-000000000001',
  },
  {
    id: '90000000-0000-4000-8000-000000000005',
    accountId: '70000000-0000-4000-8000-000000000001',
    date: '2026-11-11',
    amount: -200000,
    currency: 'XAF',
    description: 'Retrait guichet',
    externalId: 'AFB-TRX-838209',
    source: 'import',
    matchStatus: 'unmatched',
    importBatchId: '80000000-0000-4000-8000-000000000001',
  },
  {
    id: '90000000-0000-4000-8000-000000000010',
    accountId: '70000000-0000-4000-8000-000000000001',
    date: '2026-11-10',
    amount: -120000,
    currency: 'XAF',
    description: 'Commissions bancaires mensuelles',
    externalId: 'AFB-TRX-838002',
    source: 'import',
    matchStatus: 'unmatched',
    importBatchId: '80000000-0000-4000-8000-000000000001',
  },
  {
    id: '90000000-0000-4000-8000-000000000006',
    accountId: '70000000-0000-4000-8000-000000000002',
    date: '2026-11-16',
    amount: 225000,
    currency: 'XAF',
    description: 'Paiement reçu — Cabinet Nguema & Associés',
    externalId: 'OM-20261116-551',
    source: 'provider',
    matchStatus: 'unmatched',
  },
  {
    id: '90000000-0000-4000-8000-000000000007',
    accountId: '70000000-0000-4000-8000-000000000002',
    date: '2026-11-15',
    amount: -38000,
    currency: 'XAF',
    description: 'Course professionnelle — CityCab',
    externalId: 'OM-20261115-318',
    source: 'provider',
    matchStatus: 'matched',
    accountingEntryId: '50000000-0000-4000-8000-000000000003',
    accountingEntryNumber: 'TRX-2026-1046',
  },
  {
    id: '90000000-0000-4000-8000-000000000008',
    accountId: '70000000-0000-4000-8000-000000000003',
    date: '2026-11-16',
    amount: -72500,
    currency: 'XAF',
    description: 'Achat fournitures — Papeterie du Centre',
    externalId: 'MTN-20261116-8207',
    source: 'provider',
    matchStatus: 'unmatched',
  },
  {
    id: '90000000-0000-4000-8000-000000000009',
    accountId: '70000000-0000-4000-8000-000000000004',
    date: '2026-11-09',
    amount: -96500,
    currency: 'XAF',
    description: 'Forfait internet professionnel — Camtel',
    source: 'manual',
    matchStatus: 'matched',
    accountingEntryId: '50000000-0000-4000-8000-000000000006',
    accountingEntryNumber: 'TRX-2026-1043',
  },
];

export function getAccountTransactions(accountId: string): DemoAccountTransaction[] {
  return demoAccountTransactions
    .filter((transaction) => transaction.accountId === accountId)
    .sort((left, right) => right.date.localeCompare(left.date));
}

export function getFinancialAccountBalance(accountId: string): number {
  const account = demoFinancialAccounts.find((item) => item.id === accountId);
  if (!account) return 0;
  return (
    account.openingBalance +
    getAccountTransactions(accountId).reduce((sum, transaction) => sum + transaction.amount, 0)
  );
}

export function formatTreasuryMoney(amount: number, currency = 'XAF'): string {
  return `${new Intl.NumberFormat('fr-FR').format(Math.abs(amount))} ${currency}`;
}
