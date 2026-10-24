'use client';

/**
 * Rôle : QR code (attestations, factures).
 *
 * À implémenter :
 *   - export function QrCode({ value, size })
 */
import type { ReactNode } from 'react';

export interface QrCodeProps {
  children?: ReactNode;
}

/** Composant QrCode — squelette à compléter. */
export function QrCode({ children }: QrCodeProps) {
  return <div data-component="qr-code">{children}</div>;
}
