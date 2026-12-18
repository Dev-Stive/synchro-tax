export type DemoNotification = {
  id: string;
  userId: string;
  organizationId: string;
  type: string;
  params: Record<string, string>;
  relatedObjectType: string;
  relatedObjectId: string;
  isDemonstration?: boolean;
  createdAt: string;
  readAt: string | null;
};

export const demoNotifications: DemoNotification[] = [
  {
    id: '80000000-0000-4000-8000-000000000007',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'tax.obligation_due',
    params: { name: 'Cotisations CNPS — octobre 2026', dueDate: '2026-11-30', scope: 'cnps_demo' },
    relatedObjectType: 'declaration_case',
    relatedObjectId: '20000000-0000-4000-8000-000000000006',
    isDemonstration: true,
    createdAt: '2026-11-17T08:45:00+01:00',
    readAt: null,
  },
  {
    id: '80000000-0000-4000-8000-000000000008',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'declaration.review_required',
    params: { reference: 'DECL-CNPS-DEMO-2026-09-001' },
    relatedObjectType: 'declaration_case',
    relatedObjectId: '20000000-0000-4000-8000-000000000007',
    isDemonstration: true,
    createdAt: '2026-11-16T15:20:00+01:00',
    readAt: null,
  },
  {
    id: '80000000-0000-4000-8000-000000000009',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'declaration.correction_requested',
    params: {
      reference: 'DECL-CNPS-DEMO-2026-06-001',
      reason: 'Exemple de correction interne fictive; aucune demande officielle.',
    },
    relatedObjectType: 'declaration_case',
    relatedObjectId: '20000000-0000-4000-8000-000000000010',
    isDemonstration: true,
    createdAt: '2026-11-14T13:40:00+01:00',
    readAt: null,
  },
  {
    id: '80000000-0000-4000-8000-000000000001',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'tax.obligation_due',
    params: { name: 'Declaration TVA - novembre 2026', dueDate: '2026-11-18' },
    relatedObjectType: 'organization_obligation',
    relatedObjectId: '10000000-0000-4000-8000-000000000001',
    createdAt: '2026-11-17T08:15:00+01:00',
    readAt: null,
  },
  {
    id: '80000000-0000-4000-8000-000000000002',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'declaration.correction_requested',
    params: {
      reference: 'DECL-2026-0028',
      reason: 'Le justificatif de l adresse professionnelle est manquant.',
    },
    relatedObjectType: 'declaration_case',
    relatedObjectId: '20000000-0000-4000-8000-000000000004',
    createdAt: '2026-11-16T14:40:00+01:00',
    readAt: null,
  },
  {
    id: '80000000-0000-4000-8000-000000000003',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'invoice.payment_received',
    params: { reference: 'FAC-2026-0084', amount: '485000 XAF', party: 'ETS Mboa Services' },
    relatedObjectType: 'invoice',
    relatedObjectId: '30000000-0000-4000-8000-000000000001',
    createdAt: '2026-11-14T16:10:00+01:00',
    readAt: '2026-11-15T09:00:00+01:00',
  },
  {
    id: '80000000-0000-4000-8000-000000000004',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'accounting.receipt_missing',
    params: { reference: 'TRX-2026-1047', description: 'Achat de papier et consommables' },
    relatedObjectType: 'accounting_entry',
    relatedObjectId: '50000000-0000-4000-8000-000000000002',
    createdAt: '2026-11-14T10:25:00+01:00',
    readAt: null,
  },
  {
    id: '80000000-0000-4000-8000-000000000005',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'organization.verification_action_required',
    params: {
      name: 'Profil fiscal',
      detail: 'Ajoutez un justificatif recent pour finaliser la verification.',
    },
    relatedObjectType: 'organization',
    relatedObjectId: '00000000-0000-4000-8000-000000000002',
    createdAt: '2026-11-13T11:00:00+01:00',
    readAt: '2026-11-14T08:05:00+01:00',
  },
  {
    id: '80000000-0000-4000-8000-000000000006',
    userId: '00000000-0000-4000-8000-000000000001',
    organizationId: '00000000-0000-4000-8000-000000000002',
    type: 'documents.scan_completed',
    params: { name: 'avis-virement-akwa-nov.pdf' },
    relatedObjectType: 'document',
    relatedObjectId: '60000000-0000-4000-8000-000000000001',
    createdAt: '2026-11-12T09:12:00+01:00',
    readAt: '2026-11-12T10:15:00+01:00',
  },
];

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'push';
export type DemoNotificationPreference = {
  eventType: string;
  channel: NotificationChannel;
  isEnabled: boolean;
};

const channels: NotificationChannel[] = ['in_app', 'email', 'sms', 'push'];
const events = [
  'tax.obligation_due',
  'declaration.review_required',
  'declaration.correction_requested',
  'invoice.payment_received',
  'accounting.receipt_missing',
  'organization.verification_action_required',
  'documents.scan_completed',
];
const enabled: Record<string, NotificationChannel[]> = {
  'tax.obligation_due': ['in_app', 'email', 'push'],
  'declaration.review_required': ['in_app', 'email', 'push'],
  'declaration.correction_requested': ['in_app', 'email', 'push'],
  'invoice.payment_received': ['in_app', 'email'],
  'accounting.receipt_missing': ['in_app', 'push'],
  'organization.verification_action_required': ['in_app', 'email', 'sms'],
  'documents.scan_completed': ['in_app'],
};

export const demoNotificationPreferences: DemoNotificationPreference[] = events.flatMap(
  (eventType) =>
    channels.map((channel) => ({
      eventType,
      channel,
      isEnabled: enabled[eventType]?.includes(channel) ?? false,
    })),
);

export const demoNotificationEvents = [
  { eventType: 'tax.obligation_due', label: 'Echeance fiscale proche', category: 'Fiscalite' },
  {
    eventType: 'declaration.review_required',
    label: 'Declaration a reviser',
    category: 'Fiscalite',
  },
  {
    eventType: 'declaration.correction_requested',
    label: 'Correction de declaration demandee',
    category: 'Fiscalite',
  },
  {
    eventType: 'invoice.payment_received',
    label: 'Reglement de facture recu',
    category: 'Facturation et paiements',
  },
  {
    eventType: 'accounting.receipt_missing',
    label: 'Justificatif manquant',
    category: 'Comptabilite',
  },
  {
    eventType: 'organization.verification_action_required',
    label: 'Verification du profil a completer',
    category: 'Organisation',
  },
  {
    eventType: 'documents.scan_completed',
    label: 'Analyse de document terminee',
    category: 'Documents',
  },
] as const;
