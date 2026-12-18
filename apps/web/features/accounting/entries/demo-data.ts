export type DemoAccountingEntry = {
  id: string;
  number: string;
  kind: 'income' | 'expense';
  date: string;
  amount: number;
  category: string;
  description: string;
  party?: string;
  paymentMethod: 'cash' | 'bank_transfer' | 'mobile_money' | 'other';
  financialAccount: string;
  status: 'draft' | 'validated' | 'corrected' | 'cancelled';
  hasSupportingDocument: boolean;
  documents: Array<{
    id: string;
    filename: string;
    kind: 'receipt' | 'invoice_pdf' | 'supporting_document';
    size: string;
    uploadedAt: string;
  }>;
  correction?: string;
};

export const demoAccountingEntries: DemoAccountingEntry[] = [
  {
    id: '50000000-0000-4000-8000-000000000001',
    number: 'TRX-2026-1048',
    kind: 'income',
    date: '2026-11-16',
    amount: 1450000,
    category: 'Prestations de conseil',
    description: 'Accompagnement administratif — novembre',
    party: 'Groupe Akwa Distribution',
    paymentMethod: 'bank_transfer',
    financialAccount: 'Compte courant — Afriland First Bank',
    status: 'validated',
    hasSupportingDocument: true,
    documents: [
      {
        id: '60000000-0000-4000-8000-000000000001',
        filename: 'avis-virement-akwa-nov.pdf',
        kind: 'supporting_document',
        size: '186 Ko',
        uploadedAt: '16 nov. 2026',
      },
    ],
  },
  {
    id: '50000000-0000-4000-8000-000000000002',
    number: 'TRX-2026-1047',
    kind: 'expense',
    date: '2026-11-16',
    amount: 72500,
    category: 'Fournitures de bureau',
    description: 'Achat de papier et consommables',
    party: 'Papeterie du Centre',
    paymentMethod: 'mobile_money',
    financialAccount: 'MTN Mobile Money',
    status: 'validated',
    hasSupportingDocument: false,
    documents: [],
  },
  {
    id: '50000000-0000-4000-8000-000000000003',
    number: 'TRX-2026-1046',
    kind: 'expense',
    date: '2026-11-15',
    amount: 38000,
    category: 'Transport et déplacements',
    description: 'Déplacements professionnels — semaine 46',
    party: 'CityCab Douala',
    paymentMethod: 'mobile_money',
    financialAccount: 'Orange Money',
    status: 'validated',
    hasSupportingDocument: true,
    documents: [
      {
        id: '60000000-0000-4000-8000-000000000003',
        filename: 'recu-citycab-1511.jpg',
        kind: 'receipt',
        size: '742 Ko',
        uploadedAt: '15 nov. 2026',
      },
    ],
  },
  {
    id: '50000000-0000-4000-8000-000000000004',
    number: 'TRX-2026-1045',
    kind: 'expense',
    date: '2026-11-12',
    amount: 350000,
    category: 'Loyer et charges',
    description: 'Loyer des bureaux — novembre',
    party: 'Immobilière Akwa SARL',
    paymentMethod: 'bank_transfer',
    financialAccount: 'Compte courant — Afriland First Bank',
    status: 'validated',
    hasSupportingDocument: true,
    documents: [
      {
        id: '60000000-0000-4000-8000-000000000004',
        filename: 'quittance-loyer-nov-2026.pdf',
        kind: 'receipt',
        size: '228 Ko',
        uploadedAt: '12 nov. 2026',
      },
    ],
  },
  {
    id: '50000000-0000-4000-8000-000000000005',
    number: 'TRX-2026-1044',
    kind: 'income',
    date: '2026-11-10',
    amount: 485000,
    category: 'Prestations de conseil',
    description: 'Mission comptable et fiscale — octobre',
    party: 'ETS Mboa Services',
    paymentMethod: 'bank_transfer',
    financialAccount: 'Compte courant — Afriland First Bank',
    status: 'validated',
    hasSupportingDocument: true,
    documents: [
      {
        id: '60000000-0000-4000-8000-000000000005',
        filename: 'FAC-2026-0084.pdf',
        kind: 'invoice_pdf',
        size: '312 Ko',
        uploadedAt: '10 nov. 2026',
      },
    ],
  },
  {
    id: '50000000-0000-4000-8000-000000000006',
    number: 'TRX-2026-1043',
    kind: 'expense',
    date: '2026-11-09',
    amount: 96500,
    category: 'Internet et télécommunications',
    description: 'Forfait internet professionnel',
    party: 'Camtel',
    paymentMethod: 'other',
    financialAccount: 'Caisse',
    status: 'validated',
    hasSupportingDocument: false,
    documents: [],
  },
  {
    id: '50000000-0000-4000-8000-000000000007',
    number: 'TRX-2026-1049',
    kind: 'income',
    date: '2026-11-17',
    amount: 225000,
    category: 'Prestations de conseil',
    description: 'Acompte — diagnostic de gestion',
    party: 'Cabinet Nguema & Associés',
    paymentMethod: 'bank_transfer',
    financialAccount: 'Compte courant — Afriland First Bank',
    status: 'draft',
    hasSupportingDocument: false,
    documents: [],
  },
];

export function formatAccountingMoney(amount: number, currency = 'XAF'): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency}`;
}
