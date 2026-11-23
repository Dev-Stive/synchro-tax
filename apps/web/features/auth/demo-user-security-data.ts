export const demoUserSessions = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    client: 'Chrome sur Windows',
    detail: 'Navigateur web · Windows 11',
    createdAt: '2026-11-12T09:20:00+01:00',
    lastSeenAt: '2026-11-17T10:42:00+01:00',
    expiresAt: '2026-11-18T10:42:00+01:00',
    current: true,
  },
  {
    id: '91111111-1111-4111-8111-111111111112',
    client: 'Safari sur iPhone',
    detail: 'Application web mobile · iOS',
    createdAt: '2026-11-08T18:05:00+01:00',
    lastSeenAt: '2026-11-16T20:17:00+01:00',
    expiresAt: '2026-11-19T18:05:00+01:00',
    current: false,
  },
  {
    id: '91111111-1111-4111-8111-111111111113',
    client: 'Firefox sur macOS',
    detail: 'Navigateur web · macOS',
    createdAt: '2026-10-29T07:30:00+01:00',
    lastSeenAt: '2026-11-11T16:52:00+01:00',
    expiresAt: '2026-11-12T07:30:00+01:00',
    current: false,
  },
];

export const demoMfaFactors = [
  {
    id: '92000000-0000-4000-8000-000000000001',
    kind: 'totp',
    label: 'Application d authentification',
    confirmedAt: '2026-05-04T10:15:00+01:00',
    lastUsedAt: '2026-11-16T09:14:00+01:00',
    active: true,
  },
  {
    id: '92000000-0000-4000-8000-000000000002',
    kind: 'webauthn',
    label: 'Windows Hello',
    confirmedAt: '2026-08-19T15:45:00+01:00',
    lastUsedAt: '2026-11-17T08:02:00+01:00',
    active: true,
  },
] as const;

export const demoRecoveryCodesRemaining = 6;
