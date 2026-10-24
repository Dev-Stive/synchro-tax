'use client';

/**
 * Rôle : Lecteur PDF embarqué.
 *
 * À implémenter :
 *   - export function PdfViewer({ url })
 */
import type { ReactNode } from 'react';

export interface PdfViewerProps {
  children?: ReactNode;
}

/** Composant PdfViewer — squelette à compléter. */
export function PdfViewer({ children }: PdfViewerProps) {
  return <div data-component="pdf-viewer">{children}</div>;
}
