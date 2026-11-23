export type DeclarationEvent = {
  type: 'status_change' | 'review' | 'submission_request' | 'submission_response' | 'note';
  title: string;
  detail: string;
  at: string;
};

export type DemoDeclaration = {
  id: string;
  reference: string;
  obligationId: string;
  obligation: string;
  period: string;
  amount: number;
  status:
    | 'draft'
    | 'prepared'
    | 'awaiting_review'
    | 'ready'
    | 'submitting'
    | 'submitted'
    | 'accepted'
    | 'rejected'
    | 'error'
    | 'cancelled';
  updatedAt: string;
  eventSummary: string;
  events: DeclarationEvent[];
  externalReference?: string;
  externalConfirmedAt?: string;
  confirmationSource?: 'integration' | 'manual_proof';
  rejectionReason?: string;
  correctionRequest?: { title: string; detail: string; detectedAt: string; resolved: boolean };
  cnpsDemo?: {
    employerName: string;
    employerNumberMasked: string;
    authority: string;
    declarationReference: string;
    payrollPeriod: string;
    payrollRunId: string;
    payrollRunReference: string;
    paymentStatus: 'not_started' | 'pending_demo' | 'paid_demo' | 'blocked_demo';
    dataLabel: string;
  };
};

/** Fictional CNPS data for the demo UI only. These values are not official references. */
export const demoCnpsEmployer = {
  name: 'Entreprise de démonstration',
  country: 'Cameroun',
  employerNumberMasked: 'DEMO-CNPS-••••-4821',
  authority: 'CNPS Cameroun (démo)',
} as const;

export const declarationStatusLabels: Record<DemoDeclaration['status'], string> = {
  draft: 'Brouillon',
  prepared: 'Préparée',
  awaiting_review: 'En révision',
  ready: 'Prête à transmettre',
  submitting: 'Transmission en cours',
  submitted: 'Transmise',
  accepted: 'Acceptée',
  rejected: 'À corriger',
  error: 'Erreur de transmission',
  cancelled: 'Annulée',
};

export const demoDeclarations: DemoDeclaration[] = [
  {
    id: '20000000-0000-4000-8000-000000000006',
    reference: 'DECL-CNPS-DEMO-2026-10-001',
    obligationId: '10000000-0000-4000-8000-000000000011',
    obligation: 'Cotisations sociales CNPS — démonstration',
    period: 'Octobre 2026',
    amount: 0,
    status: 'draft',
    updatedAt: '2026-11-17T08:35:00+01:00',
    eventSummary: 'Brouillon fictif lié à la paie d’octobre',
    cnpsDemo: {
      employerName: demoCnpsEmployer.name,
      employerNumberMasked: demoCnpsEmployer.employerNumberMasked,
      authority: demoCnpsEmployer.authority,
      declarationReference: 'CNPS-DEMO-2026-10-001',
      payrollPeriod: 'Octobre 2026',
      payrollRunId: '30000000-0000-4000-8000-000000000001',
      payrollRunReference: 'PAIE-DEMO-2026-10-001',
      paymentStatus: 'not_started',
      dataLabel: 'Données fictives — aucune déclaration ni référence officielle',
    },
    events: [
      {
        type: 'status_change',
        title: 'Brouillon CNPS créé',
        detail: 'Dossier de démonstration associé à la période de paie d’octobre 2026.',
        at: '2026-11-17T08:10:00+01:00',
      },
      {
        type: 'note',
        title: 'Référence de démonstration',
        detail: 'CNPS-DEMO-2026-10-001 est une référence fictive, sans valeur auprès de la CNPS.',
        at: '2026-11-17T08:35:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000007',
    reference: 'DECL-CNPS-DEMO-2026-09-001',
    obligationId: '10000000-0000-4000-8000-000000000012',
    obligation: 'Cotisations sociales CNPS — démonstration',
    period: 'Septembre 2026',
    amount: 0,
    status: 'awaiting_review',
    updatedAt: '2026-10-05T10:20:00+01:00',
    eventSummary: 'Vérification interne simulée',
    cnpsDemo: {
      employerName: demoCnpsEmployer.name,
      employerNumberMasked: demoCnpsEmployer.employerNumberMasked,
      authority: demoCnpsEmployer.authority,
      declarationReference: 'CNPS-DEMO-2026-09-001',
      payrollPeriod: 'Septembre 2026',
      payrollRunId: '30000000-0000-4000-8000-000000000002',
      payrollRunReference: 'PAIE-DEMO-2026-09-001',
      paymentStatus: 'not_started',
      dataLabel: 'Données fictives — aucune déclaration ni référence officielle',
    },
    events: [
      {
        type: 'status_change',
        title: 'Dossier préparé (démo)',
        detail: 'Un lot de paie fictif est associé à cette période.',
        at: '2026-10-05T09:40:00+01:00',
      },
      {
        type: 'review',
        title: 'À réviser',
        detail: 'Exemple de contrôle interne avant toute transmission réelle.',
        at: '2026-10-05T10:20:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000008',
    reference: 'DECL-CNPS-DEMO-2026-08-001',
    obligationId: '10000000-0000-4000-8000-000000000013',
    obligation: 'Cotisations sociales CNPS — démonstration',
    period: 'Août 2026',
    amount: 0,
    status: 'submitted',
    updatedAt: '2026-09-04T14:10:00+01:00',
    eventSummary: 'Transmission simulée · confirmation fictive',
    cnpsDemo: {
      employerName: demoCnpsEmployer.name,
      employerNumberMasked: demoCnpsEmployer.employerNumberMasked,
      authority: demoCnpsEmployer.authority,
      declarationReference: 'CNPS-DEMO-2026-08-001',
      payrollPeriod: 'Août 2026',
      payrollRunId: '30000000-0000-4000-8000-000000000003',
      payrollRunReference: 'PAIE-DEMO-2026-08-001',
      paymentStatus: 'pending_demo',
      dataLabel: 'Données fictives — aucune déclaration ni référence officielle',
    },
    events: [
      {
        type: 'status_change',
        title: 'Dossier préparé (démo)',
        detail: 'Le dossier fictif a été marqué prêt pour la simulation.',
        at: '2026-09-04T13:30:00+01:00',
      },
      {
        type: 'submission_request',
        title: 'Transmission simulée',
        detail: 'Aucun envoi au portail CNPS n’a été effectué.',
        at: '2026-09-04T14:10:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000009',
    reference: 'DECL-CNPS-DEMO-2026-07-001',
    obligationId: '10000000-0000-4000-8000-000000000014',
    obligation: 'Cotisations sociales CNPS — démonstration',
    period: 'Juillet 2026',
    amount: 0,
    status: 'accepted',
    updatedAt: '2026-08-06T11:12:00+01:00',
    eventSummary: 'Acceptation simulée · référence fictive',
    externalReference: 'CNPS-DEMO-ACCEPT-2026-07-001',
    externalConfirmedAt: '2026-08-06T11:12:00+01:00',
    confirmationSource: 'manual_proof',
    cnpsDemo: {
      employerName: demoCnpsEmployer.name,
      employerNumberMasked: demoCnpsEmployer.employerNumberMasked,
      authority: demoCnpsEmployer.authority,
      declarationReference: 'CNPS-DEMO-2026-07-001',
      payrollPeriod: 'Juillet 2026',
      payrollRunId: '30000000-0000-4000-8000-000000000004',
      payrollRunReference: 'PAIE-DEMO-2026-07-001',
      paymentStatus: 'paid_demo',
      dataLabel: 'Données fictives — statut et référence sans valeur officielle',
    },
    events: [
      {
        type: 'submission_request',
        title: 'Transmission simulée',
        detail: 'Aucun dépôt réel auprès de la CNPS.',
        at: '2026-08-06T10:46:00+01:00',
      },
      {
        type: 'submission_response',
        title: 'Acceptation simulée',
        detail:
          'Référence fictive CNPS-DEMO-ACCEPT-2026-07-001. Cette acceptation n’est pas officielle.',
        at: '2026-08-06T11:12:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000010',
    reference: 'DECL-CNPS-DEMO-2026-06-001',
    obligationId: '10000000-0000-4000-8000-000000000015',
    obligation: 'Cotisations sociales CNPS — démonstration',
    period: 'Juin 2026',
    amount: 0,
    status: 'rejected',
    updatedAt: '2026-07-07T13:40:00+01:00',
    eventSummary: 'Correction demandée (simulation)',
    rejectionReason: 'Exemple : une information employé fictive reste à compléter.',
    correctionRequest: {
      title: 'Compléter une information de démonstration',
      detail: 'Cet exemple illustre une demande de correction. Il ne provient pas de la CNPS.',
      detectedAt: '2026-07-07T13:40:00+01:00',
      resolved: false,
    },
    cnpsDemo: {
      employerName: demoCnpsEmployer.name,
      employerNumberMasked: demoCnpsEmployer.employerNumberMasked,
      authority: demoCnpsEmployer.authority,
      declarationReference: 'CNPS-DEMO-2026-06-001',
      payrollPeriod: 'Juin 2026',
      payrollRunId: '30000000-0000-4000-8000-000000000005',
      payrollRunReference: 'PAIE-DEMO-2026-06-001',
      paymentStatus: 'blocked_demo',
      dataLabel: 'Données fictives — demande de correction simulée',
    },
    events: [
      {
        type: 'status_change',
        title: 'Dossier soumis à revue (démo)',
        detail: 'Exemple de vérification interne.',
        at: '2026-07-06T10:15:00+01:00',
      },
      {
        type: 'review',
        title: 'Correction demandée (simulation)',
        detail: 'Exemple de correction interne, sans retour de la CNPS.',
        at: '2026-07-07T13:40:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000001',
    reference: 'DECL-2026-0042',
    obligationId: '10000000-0000-4000-8000-000000000001',
    obligation: 'TVA — déclaration mensuelle',
    period: 'Octobre 2026',
    amount: 245000,
    status: 'draft',
    updatedAt: '2026-11-17T08:35:00+01:00',
    eventSummary: 'Brouillon créé aujourd’hui',
    events: [
      {
        type: 'status_change',
        title: 'Dossier créé',
        detail: 'Le dossier a été ouvert pour la période d’octobre.',
        at: '2026-11-17T08:10:00+01:00',
      },
      {
        type: 'note',
        title: 'Calcul fiscal associé',
        detail: 'Estimation de démonstration : 245 000 XAF.',
        at: '2026-11-17T08:35:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    reference: 'DECL-2026-0043',
    obligationId: '10000000-0000-4000-8000-000000000002',
    obligation: 'Retenue à la source',
    period: 'Octobre 2026',
    amount: 120000,
    status: 'awaiting_review',
    updatedAt: '2026-11-16T15:20:00+01:00',
    eventSummary: 'En attente de revue',
    events: [
      {
        type: 'status_change',
        title: 'Dossier préparé',
        detail: 'Les informations de la période ont été réunies.',
        at: '2026-11-16T14:05:00+01:00',
      },
      {
        type: 'review',
        title: 'Envoyé en révision',
        detail: 'Une seconde personne doit vérifier le dossier avant envoi.',
        at: '2026-11-16T15:20:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    reference: 'DECL-2026-0031',
    obligationId: '10000000-0000-4000-8000-000000000004',
    obligation: 'TVA — déclaration mensuelle',
    period: 'Septembre 2026',
    amount: 215000,
    status: 'accepted',
    updatedAt: '2026-10-18T11:12:00+01:00',
    eventSummary: 'Acceptée le 18 oct.',
    externalReference: 'DGI-CM-DEMO-008731',
    externalConfirmedAt: '2026-10-18T11:12:00+01:00',
    confirmationSource: 'manual_proof',
    events: [
      {
        type: 'status_change',
        title: 'Dossier préparé',
        detail: 'Déclaration prête pour transmission.',
        at: '2026-10-17T09:20:00+01:00',
      },
      {
        type: 'submission_request',
        title: 'Transmission demandée',
        detail: 'Envoi manuel simulé dans cette démonstration.',
        at: '2026-10-18T10:46:00+01:00',
      },
      {
        type: 'submission_response',
        title: 'Déclaration acceptée',
        detail: 'Référence de confirmation fictive : DGI-CM-DEMO-008731.',
        at: '2026-10-18T11:12:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    reference: 'DECL-2026-0028',
    obligationId: '10000000-0000-4000-8000-000000000005',
    obligation: 'Contribution des patentes',
    period: 'Exercice 2026',
    amount: 175000,
    status: 'rejected',
    updatedAt: '2026-11-14T13:40:00+01:00',
    eventSummary: 'Correction demandée',
    rejectionReason: 'Le justificatif de l’adresse professionnelle est manquant.',
    correctionRequest: {
      title: 'Ajouter un justificatif d’adresse',
      detail: 'Le dossier doit contenir une pièce récente confirmant l’adresse de l’établissement.',
      detectedAt: '2026-11-14T13:40:00+01:00',
      resolved: false,
    },
    events: [
      {
        type: 'status_change',
        title: 'Dossier transmis pour revue',
        detail: 'Contrôle des éléments déclarés.',
        at: '2026-11-13T10:15:00+01:00',
      },
      {
        type: 'review',
        title: 'Correction demandée',
        detail: 'Le justificatif de l’adresse professionnelle est manquant.',
        at: '2026-11-14T13:40:00+01:00',
      },
    ],
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    reference: 'DECL-2026-0044',
    obligationId: '10000000-0000-4000-8000-000000000003',
    obligation: 'Acompte d’impôt sur les sociétés',
    period: '4ᵉ trimestre 2026',
    amount: 390000,
    status: 'submitted',
    updatedAt: '2026-11-17T09:05:00+01:00',
    eventSummary: 'Transmise · confirmation attendue',
    events: [
      {
        type: 'status_change',
        title: 'Dossier préparé et validé',
        detail: 'Le dossier a passé la revue interne.',
        at: '2026-11-16T16:12:00+01:00',
      },
      {
        type: 'submission_request',
        title: 'Transmission demandée',
        detail: 'Envoi manuel simulé ; une confirmation est attendue.',
        at: '2026-11-17T09:05:00+01:00',
      },
    ],
  },
];

export function formatDeclarationAmount(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} XAF`;
}
