export type DemoDocument = {
  id: string;
  filename: string;
  kind: 'receipt' | 'invoice_pdf' | 'supporting_document' | 'declaration_proof' | 'other';
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  scanStatus: 'pending' | 'clean' | 'infected' | 'failed';
  createdAt: string;
  uploadedBy: string;
  isDemonstration?: boolean;
  target:
    | { type: 'entry'; id: string; label: string; detail: string }
    | { type: 'invoice'; id: string; label: string; detail: string }
    | { type: 'declaration'; id: string; label: string; detail: string }
    | { type: 'profile'; label: string; detail: string };
};

export const demoDocuments: DemoDocument[] = [
  {
    id: '60000000-0000-4000-8000-000000000001',
    filename: 'avis-virement-akwa-nov.pdf',
    kind: 'supporting_document',
    mimeType: 'application/pdf',
    sizeBytes: 190464,
    sha256: 'a'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-11-16T10:22:00+01:00',
    uploadedBy: 'Amina Fotso',
    target: {
      type: 'entry',
      id: '50000000-0000-4000-8000-000000000001',
      label: 'TRX-2026-1048',
      detail: 'Virement Groupe Akwa Distribution',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000003',
    filename: 'recu-citycab-1511.jpg',
    kind: 'receipt',
    mimeType: 'image/jpeg',
    sizeBytes: 759808,
    sha256: 'b'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-11-15T16:08:00+01:00',
    uploadedBy: 'Amina Fotso',
    target: {
      type: 'entry',
      id: '50000000-0000-4000-8000-000000000003',
      label: 'TRX-2026-1046',
      detail: 'Deplacements professionnels - CityCab',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000004',
    filename: 'quittance-loyer-nov-2026.pdf',
    kind: 'receipt',
    mimeType: 'application/pdf',
    sizeBytes: 233472,
    sha256: 'c'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-11-12T09:45:00+01:00',
    uploadedBy: 'Amina Fotso',
    target: {
      type: 'entry',
      id: '50000000-0000-4000-8000-000000000004',
      label: 'TRX-2026-1045',
      detail: 'Loyer des bureaux - novembre',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000005',
    filename: 'FAC-2026-0084.pdf',
    kind: 'invoice_pdf',
    mimeType: 'application/pdf',
    sizeBytes: 319488,
    sha256: 'd'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-11-10T14:12:00+01:00',
    uploadedBy: 'Amina Fotso',
    target: {
      type: 'entry',
      id: '50000000-0000-4000-8000-000000000005',
      label: 'TRX-2026-1044',
      detail: 'Mission comptable et fiscale - ETS Mboa Services',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000006',
    filename: 'facture-FAC-2026-0084-client.pdf',
    kind: 'invoice_pdf',
    mimeType: 'application/pdf',
    sizeBytes: 284672,
    sha256: 'e'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-11-02T11:05:00+01:00',
    uploadedBy: 'Amina Fotso',
    target: {
      type: 'invoice',
      id: '30000000-0000-4000-8000-000000000001',
      label: 'FAC-2026-0084',
      detail: 'ETS Mboa Services',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000007',
    filename: 'attestation-identification-entreprise.pdf',
    kind: 'supporting_document',
    mimeType: 'application/pdf',
    sizeBytes: 512000,
    sha256: 'f'.repeat(64),
    scanStatus: 'pending',
    createdAt: '2026-11-17T08:30:00+01:00',
    uploadedBy: 'Amina Fotso',
    target: {
      type: 'profile',
      label: 'Profil de l organisation',
      detail: 'Verification de l organisation',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000008',
    filename: 'recapitulatif-paie-demo-2026-07.pdf',
    kind: 'supporting_document',
    mimeType: 'application/pdf',
    sizeBytes: 142336,
    sha256: '1'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-08-06T09:10:00+01:00',
    uploadedBy: 'Amina Fotso',
    isDemonstration: true,
    target: {
      type: 'declaration',
      id: '20000000-0000-4000-8000-000000000009',
      label: 'DECL-CNPS-DEMO-2026-07-001',
      detail: 'Récapitulatif de paie fictif · juillet 2026',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000009',
    filename: 'bordereau-cotisations-cnps-demo-2026-07.pdf',
    kind: 'declaration_proof',
    mimeType: 'application/pdf',
    sizeBytes: 98304,
    sha256: '2'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-08-06T09:12:00+01:00',
    uploadedBy: 'Amina Fotso',
    isDemonstration: true,
    target: {
      type: 'declaration',
      id: '20000000-0000-4000-8000-000000000009',
      label: 'DECL-CNPS-DEMO-2026-07-001',
      detail: 'Bordereau indicatif fictif · cotisations à valider',
    },
  },
  {
    id: '60000000-0000-4000-8000-000000000010',
    filename: 'preuve-paiement-cnps-demo-2026-07.pdf',
    kind: 'receipt',
    mimeType: 'application/pdf',
    sizeBytes: 76800,
    sha256: '3'.repeat(64),
    scanStatus: 'clean',
    createdAt: '2026-08-06T09:14:00+01:00',
    uploadedBy: 'Amina Fotso',
    isDemonstration: true,
    target: {
      type: 'declaration',
      id: '20000000-0000-4000-8000-000000000009',
      label: 'DECL-CNPS-DEMO-2026-07-001',
      detail: 'Preuve de paiement fictive · sans valeur officielle',
    },
  },
];

export const demoDocumentKinds: Record<DemoDocument['kind'], string> = {
  receipt: 'Recu',
  invoice_pdf: 'Facture PDF',
  supporting_document: 'Justificatif',
  declaration_proof: 'Preuve de declaration',
  other: 'Autre',
};

export function formatDocumentSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
    : `${Math.round(bytes / 1024)} Ko`;
}
