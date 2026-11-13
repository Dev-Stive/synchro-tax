/* eslint-disable @typescript-eslint/no-explicit-any */
// src/components/tables/users/nurses-columns.tsx

/**
 * @module tables/users/nurses-columns
 * @description Colonnes pour le tableau des infirmiers (Nurse)
 * @author Stive Junior
 * @version 1.0.0
 */

import type { ColumnDef } from '@tanstack/react-table';
import { Briefcase, Hospital, User as UserIcon, Mail, Phone } from 'lucide-react';
import type { Nurse } from '@/types/models';
import { createEditableColumn, createAvatarColumn } from '@/components/tables/factory';
import { emailSchema, nameSchema, phoneSchema } from '@/lib/validators/base.validator';

export interface NurseColumnsOptions {
  onUpdateNurse?: (nurse: Nurse, updates: Partial<Nurse>) => Promise<void>;
}

export function getNurseColumns({ onUpdateNurse }: NurseColumnsOptions = {}): ColumnDef<Nurse>[] {
  const defaultUpdate = async (row: Nurse, value: any, field: keyof Nurse) => {
    if (onUpdateNurse) await onUpdateNurse(row, { [field]: value });
    else console.warn(`Aucun gestionnaire pour ${String(field)}`);
  };

  const columns: ColumnDef<Nurse>[] = [];

  columns.push(
    createAvatarColumn({
      accessorKey: 'lastName',
      title: 'Avatar',
      getInitials: (n) => `${n.firstName[0]}${n.lastName[0]}`,
      getAvatarUrl: (n) => n.avatarUrl,
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'firstName',
      title: 'Prénom',
      icon: UserIcon,
      editType: 'text',
      schema: nameSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'firstName'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'lastName',
      title: 'Nom',
      icon: UserIcon,
      editType: 'text',
      schema: nameSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'lastName'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'email',
      title: 'Email',
      icon: Mail,
      editType: 'email',
      schema: emailSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'email'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'phone',
      title: 'Téléphone',
      icon: Phone,
      editType: 'phone',
      schema: phoneSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'phone'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'department',
      title: 'Service',
      icon: Briefcase,
      editType: 'text',
      placeholder: 'Urgences, Chirurgie...',
      onSave: (row, val) => defaultUpdate(row, val, 'department'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'licenseNumber',
      title: 'N° licence',
      icon: Hospital,
      editType: 'text',
      onSave: (row, val) => defaultUpdate(row, val, 'licenseNumber'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'hospitalAffiliation',
      title: 'Hôpital',
      editType: 'text',
      onSave: (row, val) => defaultUpdate(row, val, 'hospitalAffiliation'),
    }),
  );

  return columns;
}
