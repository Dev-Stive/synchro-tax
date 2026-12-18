export type DemoTeamMember = {
  id: string;
  name: string;
  email: string;
  initials: string;
  membershipStatus: 'active' | 'suspended' | 'revoked';
  joinedAt: string;
  roleCode: string;
  roleLabel: string;
  grantStatus: 'active' | 'revoked';
  periodFrom?: string;
  periodTo?: string;
  validUntil?: string;
};

export const demoTeamMembers: DemoTeamMember[] = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    name: 'Amina Fotso',
    email: 'amina@example.cm',
    initials: 'AF',
    membershipStatus: 'active',
    joinedAt: '2024-02-12',
    roleCode: 'org_owner',
    roleLabel: 'Proprietaire / representante',
    grantStatus: 'active',
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    name: 'Clarisse Mballa',
    email: 'clarisse.mballa@example.cm',
    initials: 'CM',
    membershipStatus: 'active',
    joinedAt: '2024-04-03',
    roleCode: 'preparer',
    roleLabel: 'Collaboratrice preparatrice',
    grantStatus: 'active',
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    name: 'Patrick Nguemo',
    email: 'patrick.nguemo@example.cm',
    initials: 'PN',
    membershipStatus: 'active',
    joinedAt: '2025-01-15',
    roleCode: 'approver',
    roleLabel: 'Approbateur',
    grantStatus: 'active',
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    name: 'Mireille Tchoumi',
    email: 'mireille.tchoumi@example.cm',
    initials: 'MT',
    membershipStatus: 'active',
    joinedAt: '2025-06-21',
    roleCode: 'accountant',
    roleLabel: 'Comptable / mandataire',
    grantStatus: 'active',
    periodFrom: '2026-01-01',
    periodTo: '2026-12-31',
    validUntil: '2026-12-31',
  },
  {
    id: '70000000-0000-4000-8000-000000000005',
    name: 'Jean Biyong',
    email: 'jean.biyong@example.cm',
    initials: 'JB',
    membershipStatus: 'suspended',
    joinedAt: '2025-09-08',
    roleCode: 'viewer',
    roleLabel: 'Lecture seule',
    grantStatus: 'active',
  },
];

export type DemoInvitation = {
  id: string;
  email: string;
  roleCode: string;
  roleLabel: string;
  createdAt: string;
  expiresAt: string;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  periodFrom?: string;
  periodTo?: string;
};

export const demoInvitations: DemoInvitation[] = [
  {
    id: '71000000-0000-4000-8000-000000000001',
    email: 'nadine.essomba@example.cm',
    roleCode: 'preparer',
    roleLabel: 'Collaboratrice preparatrice',
    createdAt: '2026-11-15',
    expiresAt: '2026-11-29',
    invitedBy: 'Amina Fotso',
    status: 'pending',
  },
  {
    id: '71000000-0000-4000-8000-000000000002',
    email: 'compta@cabinet-mbarga.cm',
    roleCode: 'accountant',
    roleLabel: 'Comptable / mandataire',
    createdAt: '2026-11-12',
    expiresAt: '2026-11-26',
    invitedBy: 'Amina Fotso',
    status: 'pending',
    periodFrom: '2026-01-01',
    periodTo: '2026-12-31',
  },
  {
    id: '71000000-0000-4000-8000-000000000003',
    email: 'sarah.ndongo@example.cm',
    roleCode: 'viewer',
    roleLabel: 'Lecture seule',
    createdAt: '2026-11-01',
    expiresAt: '2026-11-15',
    invitedBy: 'Patrick Nguemo',
    status: 'accepted',
  },
  {
    id: '71000000-0000-4000-8000-000000000004',
    email: 'paul.akam@example.cm',
    roleCode: 'approver',
    roleLabel: 'Approbateur',
    createdAt: '2026-10-10',
    expiresAt: '2026-10-24',
    invitedBy: 'Amina Fotso',
    status: 'expired',
  },
  {
    id: '71000000-0000-4000-8000-000000000005',
    email: 'lucie.ondo@example.cm',
    roleCode: 'preparer',
    roleLabel: 'Collaboratrice preparatrice',
    createdAt: '2026-10-28',
    expiresAt: '2026-11-11',
    invitedBy: 'Amina Fotso',
    status: 'revoked',
  },
];

export const demoOrganizationRoles = [
  {
    code: 'org_owner',
    label: 'Proprietaire / representant',
    access: 'Tous les droits de l organisation',
    tone: 'violet',
  },
  {
    code: 'org_admin',
    label: 'Administrateur de l organisation',
    access: 'Gestion de l organisation et de ses acces',
    tone: 'blue',
  },
  {
    code: 'accountant',
    label: 'Comptable / mandataire',
    access: 'Comptabilite, factures, documents et declarations',
    tone: 'green',
  },
  {
    code: 'preparer',
    label: 'Collaborateur preparateur',
    access: 'Preparation des operations et des dossiers',
    tone: 'amber',
  },
  {
    code: 'approver',
    label: 'Approbateur',
    access: 'Revue et validation des operations',
    tone: 'blue',
  },
  {
    code: 'viewer',
    label: 'Lecture seule',
    access: 'Consultation des informations autorisees',
    tone: 'neutral',
  },
] as const;
