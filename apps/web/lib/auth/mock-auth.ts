import 'server-only';

import type { LoginResponse } from '@workspace/contracts';

import { PERMISSION, type PermissionCode } from '@/lib/constants/permissions';
import type { Session, User } from '@/lib/auth/session';

export const MOCK_ORGANIZATION_ID = '00000000-0000-4000-8000-000000000002';

const mockOrganization: Session['organizations'][number] = {
  id: MOCK_ORGANIZATION_ID,
  slug: 'entreprise-demo',
  displayName: 'Entreprise de démonstration',
  countryCode: 'CM',
  organizationKind: 'legal_entity',
  kind: 'staff',
  status: 'active',
  joinedAt: '2026-01-01T00:00:00.000Z',
  roleCode: 'owner',
  details: null,
  overview: {
    members: null,
    pendingInvitations: null,
    fiscalYears: null,
    alerts: { unreadNotificationsCount: 2, verificationNeedsAction: false },
  },
};

const mockOrganizationPermissions = Object.values(PERMISSION).filter(
  (permission): permission is PermissionCode => !permission.startsWith('platform.'),
);

const mockUser: User = {
  id: '00000000-0000-4000-8000-000000000001',
  fullName: 'Amina Fotso',
  email: 'amina@example.cm',
  avatarUrl: null,
  emailVerifiedAt: '2026-02-10T09:30:00.000Z',
  phoneE164: '+237690000001',
  phoneVerifiedAt: null,
  status: 'active',
  locale: 'fr',
  lastLoginAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  anonymizedAt: null,
};

export const MOCK_SESSION_TOKEN = 'guc-local-frontend-session';

/** Active les données simulées quand aucun backend n'est configuré. */
export function isMockAuthEnabled(): boolean {
  if (process.env.MOCK_AUTH?.trim() === 'false') return false;

  const hasBackendConfig = Boolean(
    process.env.NEXT_PUBLIC_API_URL && process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
  if (!hasBackendConfig) return true;

  return process.env.NODE_ENV !== 'production' && process.env.MOCK_AUTH?.trim() === 'true';
}

export function createMockLoginResponse(): LoginResponse {
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  return {
    user: mockUser,
    session: {
      id: '11111111-1111-4111-8111-111111111111',
      createdAt,
      lastSeenAt: createdAt,
      expiresAt,
      isCurrent: true,
    },
  };
}

export function createMockSession(): Session {
  return {
    user: mockUser,
    organizations: [mockOrganization],
    recentActivity: [],
    organizationPermissions: { [MOCK_ORGANIZATION_ID]: mockOrganizationPermissions },
    platformPermissions: new Set(),
    currentOrganizationId: MOCK_ORGANIZATION_ID,
    permissions: new Set(mockOrganizationPermissions),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  };
}
