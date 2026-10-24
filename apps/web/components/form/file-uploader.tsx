'use client';

/**
 * Rôle : Upload fichier (type, taille, empreinte, analyse antivirus).
 *
 * Ressources DB touchées : documents
 *
 * À implémenter :
 *   - export function FileUploader({ onUploaded })
 *
 * Migrations d'origine : 0004_accounting
 */
import type { ReactNode } from 'react';

export interface FileUploaderProps {
  children?: ReactNode;
}

/** Composant FileUploader — squelette à compléter. */
export function FileUploader({ children }: FileUploaderProps) {
  return <div data-component="file-uploader">{children}</div>;
}
