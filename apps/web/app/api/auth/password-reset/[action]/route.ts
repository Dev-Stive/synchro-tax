import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ACTION_PATHS = {
  request: '/v1/auth/password-reset/request',
  confirm: '/v1/auth/password-reset/confirm',
} as const;

type PasswordResetAction = keyof typeof ACTION_PATHS;

function isPasswordResetAction(action: string): action is PasswordResetAction {
  return Object.hasOwn(ACTION_PATHS, action);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  const { action } = await params;
  if (!isPasswordResetAction(action)) {
    return NextResponse.json({ message: 'Action de réinitialisation inconnue.' }, { status: 404 });
  }

  const body = await request.text();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  let upstream: Response;
  try {
    upstream = await fetch(`${apiUrl}${ACTION_PATHS[action]}`, {
      method: 'POST',
      headers: {
        'content-type': request.headers.get('content-type') ?? 'application/json',
        'accept-language': request.headers.get('accept-language') ?? 'fr',
      },
      body,
    });
  } catch {
    return NextResponse.json(
      { message: 'Le service de récupération est momentanément indisponible.' },
      { status: 502 },
    );
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
    },
  });
}
