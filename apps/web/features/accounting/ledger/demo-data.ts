export type DemoLedgerAccount = {
  id: string;
  number: string;
  label: string;
  class: number;
  kind: 'asset' | 'liability' | 'equity' | 'income' | 'expense' | 'other';
  isPostable: boolean;
};

export type DemoJournalLine = {
  accountId: string;
  debit: number;
  credit: number;
  description: string;
  party?: string;
};

export type DemoJournalEntry = {
  id: string;
  entryDate: string;
  journalCode: string;
  journalName: string;
  reference: string;
  description: string;
  status: 'draft' | 'posted' | 'reversed';
  currency: 'XAF';
  sourceType: 'accounting_entry' | 'invoice' | 'invoice_payment' | 'payroll_run' | 'manual';
  lines: DemoJournalLine[];
};

export const demoLedgerAccounts: DemoLedgerAccount[] = [
  {
    id: '91000000-0000-4000-8000-000000000001',
    number: '401',
    label: 'Fournisseurs',
    class: 4,
    kind: 'liability',
    isPostable: true,
  },
  {
    id: '91000000-0000-4000-8000-000000000002',
    number: '411',
    label: 'Clients',
    class: 4,
    kind: 'asset',
    isPostable: true,
  },
  {
    id: '91000000-0000-4000-8000-000000000003',
    number: '521',
    label: 'Banques',
    class: 5,
    kind: 'asset',
    isPostable: true,
  },
  {
    id: '91000000-0000-4000-8000-000000000004',
    number: '571',
    label: 'Caisse',
    class: 5,
    kind: 'asset',
    isPostable: true,
  },
  {
    id: '91000000-0000-4000-8000-000000000005',
    number: '606',
    label: 'Achats non stockés',
    class: 6,
    kind: 'expense',
    isPostable: true,
  },
  {
    id: '91000000-0000-4000-8000-000000000006',
    number: '701',
    label: 'Ventes de prestations de services',
    class: 7,
    kind: 'income',
    isPostable: true,
  },
];

/** Journal entries and their balanced lines, fictional and local to the demo. */
export const demoJournalEntries: DemoJournalEntry[] = [
  {
    id: '92000000-0000-4000-8000-000000000001',
    entryDate: '2026-11-16',
    journalCode: 'BQ',
    journalName: 'Banque',
    reference: 'OD-2026-11-1048',
    description: 'Accompagnement administratif — novembre',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'accounting_entry',
    lines: [
      {
        accountId: demoLedgerAccounts[2]!.id,
        debit: 1_450_000,
        credit: 0,
        description: 'Virement reçu',
        party: 'Groupe Akwa Distribution',
      },
      {
        accountId: demoLedgerAccounts[5]!.id,
        debit: 0,
        credit: 1_450_000,
        description: 'Honoraires de conseil',
        party: 'Groupe Akwa Distribution',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000002',
    entryDate: '2026-11-16',
    journalCode: 'AC',
    journalName: 'Achats',
    reference: 'OD-2026-11-1047',
    description: 'Achat de papier et consommables',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'accounting_entry',
    lines: [
      {
        accountId: demoLedgerAccounts[4]!.id,
        debit: 72_500,
        credit: 0,
        description: 'Fournitures de bureau',
        party: 'Papeterie du Centre',
      },
      {
        accountId: demoLedgerAccounts[2]!.id,
        debit: 0,
        credit: 72_500,
        description: 'Paiement mobile money',
        party: 'Papeterie du Centre',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000003',
    entryDate: '2026-11-15',
    journalCode: 'AC',
    journalName: 'Achats',
    reference: 'OD-2026-11-1046',
    description: 'Déplacements professionnels — semaine 46',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'accounting_entry',
    lines: [
      {
        accountId: demoLedgerAccounts[4]!.id,
        debit: 38_000,
        credit: 0,
        description: 'Transport et déplacements',
        party: 'CityCab Douala',
      },
      {
        accountId: demoLedgerAccounts[3]!.id,
        debit: 0,
        credit: 38_000,
        description: 'Règlement caisse',
        party: 'CityCab Douala',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000004',
    entryDate: '2026-11-12',
    journalCode: 'BQ',
    journalName: 'Banque',
    reference: 'OD-2026-11-1045',
    description: 'Loyer des bureaux — novembre',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'accounting_entry',
    lines: [
      {
        accountId: demoLedgerAccounts[4]!.id,
        debit: 350_000,
        credit: 0,
        description: 'Loyer et charges',
        party: 'Immobilière Akwa SARL',
      },
      {
        accountId: demoLedgerAccounts[2]!.id,
        debit: 0,
        credit: 350_000,
        description: 'Virement bancaire',
        party: 'Immobilière Akwa SARL',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000005',
    entryDate: '2026-11-10',
    journalCode: 'VT',
    journalName: 'Ventes',
    reference: 'FAC-2026-0084',
    description: 'Mission comptable et fiscale — octobre',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'invoice',
    lines: [
      {
        accountId: demoLedgerAccounts[1]!.id,
        debit: 485_000,
        credit: 0,
        description: 'Facture client à recouvrer',
        party: 'ETS Mboa Services',
      },
      {
        accountId: demoLedgerAccounts[5]!.id,
        debit: 0,
        credit: 485_000,
        description: 'Prestations de services',
        party: 'ETS Mboa Services',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000006',
    entryDate: '2026-11-09',
    journalCode: 'CS',
    journalName: 'Caisse',
    reference: 'OD-2026-11-1043',
    description: 'Forfait internet professionnel',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'accounting_entry',
    lines: [
      {
        accountId: demoLedgerAccounts[4]!.id,
        debit: 96_500,
        credit: 0,
        description: 'Internet et télécommunications',
        party: 'Camtel',
      },
      {
        accountId: demoLedgerAccounts[3]!.id,
        debit: 0,
        credit: 96_500,
        description: 'Règlement espèces',
        party: 'Camtel',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000007',
    entryDate: '2026-11-08',
    journalCode: 'CS',
    journalName: 'Caisse',
    reference: 'OD-2026-11-1042',
    description: 'Acompte — diagnostic de gestion',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'accounting_entry',
    lines: [
      {
        accountId: demoLedgerAccounts[3]!.id,
        debit: 225_000,
        credit: 0,
        description: 'Encaissement espèces',
        party: 'Cabinet Nguema & Associés',
      },
      {
        accountId: demoLedgerAccounts[5]!.id,
        debit: 0,
        credit: 225_000,
        description: 'Prestations de services',
        party: 'Cabinet Nguema & Associés',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000008',
    entryDate: '2026-11-06',
    journalCode: 'AC',
    journalName: 'Achats',
    reference: 'ACH-2026-0231',
    description: 'Achat de fournitures informatiques',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'manual',
    lines: [
      {
        accountId: demoLedgerAccounts[4]!.id,
        debit: 270_000,
        credit: 0,
        description: 'Achats non stockés',
        party: 'Papeterie du Centre',
      },
      {
        accountId: demoLedgerAccounts[0]!.id,
        debit: 0,
        credit: 270_000,
        description: 'Facture fournisseur à régler',
        party: 'Papeterie du Centre',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000009',
    entryDate: '2026-11-04',
    journalCode: 'BQ',
    journalName: 'Banque',
    reference: 'BQ-2026-0184',
    description: 'Règlement facture fournisseur',
    status: 'posted',
    currency: 'XAF',
    sourceType: 'manual',
    lines: [
      {
        accountId: demoLedgerAccounts[0]!.id,
        debit: 270_000,
        credit: 0,
        description: 'Règlement de la dette',
        party: 'Papeterie du Centre',
      },
      {
        accountId: demoLedgerAccounts[2]!.id,
        debit: 0,
        credit: 270_000,
        description: 'Virement sortant',
        party: 'Papeterie du Centre',
      },
    ],
  },
  {
    id: '92000000-0000-4000-8000-000000000010',
    entryDate: '2026-11-17',
    journalCode: 'VT',
    journalName: 'Ventes',
    reference: 'FAC-BROUILLON-0087',
    description: 'Prestation de conseil — en attente de validation',
    status: 'draft',
    currency: 'XAF',
    sourceType: 'invoice',
    lines: [
      {
        accountId: demoLedgerAccounts[1]!.id,
        debit: 225_000,
        credit: 0,
        description: 'Facture en brouillon',
        party: 'Cabinet Nguema & Associés',
      },
      {
        accountId: demoLedgerAccounts[5]!.id,
        debit: 0,
        credit: 225_000,
        description: 'Prestation en brouillon',
        party: 'Cabinet Nguema & Associés',
      },
    ],
  },
];

export function formatLedgerAmount(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} XAF`;
}
