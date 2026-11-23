export type DemoEmployee = {
  id: string;
  organizationId: string;
  employeeNumber: string;
  fullName: string;
  positionTitle: string | null;
  hireDate: string;
  endDate: string | null;
  createdAt: string;
};

const organizationId = '00000000-0000-4000-8000-000000000002';

/** Fictional employee register for the local payroll demonstration. */
export const demoEmployees: DemoEmployee[] = [
  {
    id: '60000000-0000-4000-8000-000000000001',
    organizationId,
    employeeNumber: 'EMP-001',
    fullName: 'Awa Nguema',
    positionTitle: 'Responsable administratif',
    hireDate: '2022-03-14',
    endDate: null,
    createdAt: '2022-03-14T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000002',
    organizationId,
    employeeNumber: 'EMP-002',
    fullName: 'Daniel Moukoko',
    positionTitle: 'Comptable',
    hireDate: '2022-06-01',
    endDate: null,
    createdAt: '2022-06-01T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000003',
    organizationId,
    employeeNumber: 'EMP-003',
    fullName: 'Clarisse Etoa',
    positionTitle: 'Assistante commerciale',
    hireDate: '2023-01-09',
    endDate: null,
    createdAt: '2023-01-09T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000004',
    organizationId,
    employeeNumber: 'EMP-004',
    fullName: 'Jean-Paul Mbarga',
    positionTitle: 'Chauffeur-livreur',
    hireDate: '2023-05-22',
    endDate: null,
    createdAt: '2023-05-22T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000005',
    organizationId,
    employeeNumber: 'EMP-005',
    fullName: 'Mireille Tchana',
    positionTitle: 'Gestionnaire de stock',
    hireDate: '2024-02-12',
    endDate: null,
    createdAt: '2024-02-12T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000006',
    organizationId,
    employeeNumber: 'EMP-006',
    fullName: 'Fabrice Ndom',
    positionTitle: 'Agent de production',
    hireDate: '2024-09-02',
    endDate: null,
    createdAt: '2024-09-02T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000007',
    organizationId,
    employeeNumber: 'EMP-007',
    fullName: 'Estelle Ngono',
    positionTitle: 'Assistante de gestion',
    hireDate: '2025-01-13',
    endDate: null,
    createdAt: '2025-01-13T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000008',
    organizationId,
    employeeNumber: 'EMP-008',
    fullName: 'Patrick Essomba',
    positionTitle: 'Magasinier',
    hireDate: '2026-08-03',
    endDate: null,
    createdAt: '2026-08-03T08:00:00.000Z',
  },
  {
    id: '60000000-0000-4000-8000-000000000009',
    organizationId,
    employeeNumber: 'EMP-009',
    fullName: 'Sandrine Kotto',
    positionTitle: 'Vendeuse',
    hireDate: '2021-11-15',
    endDate: '2026-06-30',
    createdAt: '2021-11-15T08:00:00.000Z',
  },
];
