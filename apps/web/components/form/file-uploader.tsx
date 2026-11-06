/**
 * Rôle : Zone de dépôt de fichier avec drag-and-drop, feedback visuel
 * (survol, upload en cours, succès, erreur), contrainte de type et
 * taille, et liste des fichiers sélectionnés (mode single ou multiple).
 *
 * ⚠️ **`accept`** — attribut natif `accept` (`image/*`, `.pdf`, etc.).
 *    Le fichier est validé au drop ET au clic (via `file.type` +
 *    `file.name`). Un fichier non conforme déclenche `onError` et n'est
 *    PAS ajouté à la liste.
 *
 * ⚠️ **`maxSizeMb`** — borne côté client (défaut `10`). Au-delà, refus
 *    AVANT l'upload (évite un round-trip serveur inutile). Doit être
 *    ≤ la limite backend (`NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB`).
 *
 * ⚠️ **`multiple` (défaut `false`)** — un seul fichier : remplace la
 *    sélection précédente. `true` : ajoute à la liste (max `maxFiles`).
 *
 * ⚠️ **`onChange` retourne `File[]`** — le caller gère l'upload réel
 *    (POST multipart via `authApi` ou `http.post`). Ce composant ne
 *    fait QUE la sélection/validation.
 *
 * ⚠️ **Drag-and-drop** — `onDragEnter/Over/Leave/Drop`. La zone
 *    change de style (`border-primary bg-primary/5`) pendant le survol.
 *    `onDragOver` doit `preventDefault` pour autoriser le drop.
 *
 * Dépend de :
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/react` + `@hugeicons/core-free-icons`
 *     (`Upload01Icon`, `File02Icon`, `Cancel01Icon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/auth/register-form.tsx` (KYC document, optionnel)
 *   - Tout form avec upload de fichier
 */

'use client';

import { useCallback, useRef, useState } from 'react';

import { Cancel01Icon, File02Icon, Upload01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@workspace/ui/components/button';
import { cn } from '@workspace/ui/lib/utils';

export interface FileUploaderProps {
  id?: string;
  /** Fichiers sélectionnés (contrôlé). */
  value: File[];
  /** Callback de changement. */
  onChange: (files: File[]) => void;
  /** Types acceptés (`image/*`, `.pdf`, etc.). */
  accept?: string;
  /** `true` = plusieurs fichiers. */
  multiple?: boolean;
  /** Nombre max de fichiers (défaut `5`). */
  maxFiles?: number;
  /** Taille max par fichier en Mo (défaut `10`). */
  maxSizeMb?: number;
  disabled?: boolean;
  error?: string;
  /** Callback sur erreur de validation. */
  onError?: (message: string) => void;
  className?: string;
}

/**
 * Zone de dépôt de fichier avec drag-and-drop et validation.
 *
 * @example Upload simple (1 fichier)
 *   ```tsx
 *   <FileUploader
 *     value={files}
 *     onChange={setFiles}
 *     accept="image/*,.pdf"
 *     maxSizeMb={5}
 *   />
 *   ```
 *
 * @example Upload multiple (3 fichiers max)
 *   ```tsx
 *   <FileUploader
 *     value={files}
 *     onChange={setFiles}
 *     multiple
 *     maxFiles={3}
 *     accept=".pdf"
 *   />
 *   ```
 */
export function FileUploader({
  id,
  value,
  onChange,
  accept,
  multiple = false,
  maxFiles = 5,
  maxSizeMb = 10,
  disabled = false,
  error,
  onError,
  className,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const validate = useCallback(
    (file: File): boolean => {
      // Taille
      if (file.size > maxSizeMb * 1024 * 1024) {
        onError?.(`Fichier trop volumineux (max ${maxSizeMb} Mo).`);
        return false;
      }
      // Type
      if (accept) {
        const accepted = accept.split(',').map((s) => s.trim());
        const matches = accepted.some((pattern) => {
          if (pattern.startsWith('.')) {
            return file.name.toLowerCase().endsWith(pattern.toLowerCase());
          }
          if (pattern.endsWith('/*')) {
            const prefix = pattern.slice(0, -1);
            return file.type.startsWith(prefix);
          }
          return file.type === pattern;
        });
        if (!matches) {
          onError?.(`Type de fichier non accepté (${accept}).`);
          return false;
        }
      }
      return true;
    },
    [accept, maxSizeMb, onError],
  );

  const addFiles = useCallback(
    (incoming: File[]) => {
      const valid = incoming.filter(validate);
      if (valid.length === 0) return;
      if (multiple) {
        const merged = [...value, ...valid].slice(0, maxFiles);
        onChange(merged);
      } else {
        onChange([valid[0]!]);
      }
    },
    [value, onChange, validate, multiple, maxFiles],
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    addFiles(Array.from(e.dataTransfer.files));
  };

  const removeFile = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div className={cn('space-y-2', className)}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        aria-disabled={disabled}
        aria-invalid={!!error}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors',
          dragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/30',
          disabled && 'cursor-not-allowed opacity-60',
          error && 'border-destructive',
          !disabled && 'hover:border-primary/50 cursor-pointer',
        )}
      >
        <HugeiconsIcon icon={Upload01Icon} className="text-muted-foreground size-8" aria-hidden />
        <div className="text-sm">
          <span className="font-medium">Cliquez pour téléverser</span>
          <span className="text-muted-foreground"> ou glissez-déposez</span>
        </div>
        <p className="text-muted-foreground text-xs">
          {accept ? `${accept} · ` : ''}max {maxSizeMb} Mo
          {multiple ? ` · ${maxFiles} fichiers max` : ''}
        </p>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              addFiles(Array.from(e.target.files));
            }
            e.target.value = ''; // reset pour permettre re-sélection
          }}
        />
      </div>

      {value.length > 0 && (
        <ul className="space-y-1">
          {value.map((file, i) => (
            <li
              key={`${file.name}-${i}`}
              className="bg-card flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
            >
              <HugeiconsIcon
                icon={File02Icon}
                className="text-muted-foreground size-4 shrink-0"
                aria-hidden
              />
              <span className="flex-1 truncate">{file.name}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {(file.size / 1024 / 1024).toFixed(1)} Mo
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => removeFile(i)}
                aria-label={`Retirer ${file.name}`}
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="text-destructive text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
