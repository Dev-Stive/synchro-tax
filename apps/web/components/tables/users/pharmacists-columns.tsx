/* eslint-disable @typescript-eslint/no-explicit-any */
// src/components/tables/users/pharmacists-columns.tsx

/**
 * @module tables/users/pharmacists-columns
 * @description Colonnes pour le tableau des pharmaciens (Pharmacist)
 * @author Stive Junior
 * @version 1.0.0
 */

import { type ColumnDef } from '@tanstack/react-table';
import { Store, Building, User as UserIcon, Mail, Phone } from 'lucide-react';
import type { Pharmacist } from '@/types/models';
import {
  createEditableColumn,
  createAvatarColumn,
  createBadgeColumn,
} from '@/components/tables/factory';
import { emailSchema, nameSchema, phoneSchema } from '@/lib/validators/base.validator';

export interface PharmacistColumnsOptions {
  onUpdatePharmacist?: (pharmacist: Pharmacist, updates: Partial<Pharmacist>) => Promise<void>;
}

export function getPharmacistColumns({
  onUpdatePharmacist,
}: PharmacistColumnsOptions = {}): ColumnDef<Pharmacist>[] {
  const defaultUpdate = async (row: Pharmacist, value: any, field: keyof Pharmacist) => {
    if (onUpdatePharmacist) await onUpdatePharmacist(row, { [field]: value });
    else console.warn(`Aucun gestionnaire pour ${String(field)}`);
  };

  const columns: ColumnDef<Pharmacist>[] = [];

  columns.push(
    createAvatarColumn({
      accessorKey: 'avatarUrl',
      title: 'Avatar',
      getInitials: (p) => `${p.firstName[0]}${p.lastName[0]}`,
      getAvatarUrl: (p) => p.avatarUrl,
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
      accessorKey: 'pharmacyName',
      title: 'Pharmacie',
      icon: Store,
      editType: 'text',
      placeholder: 'Nom de la pharmacie',
      onSave: (row, val) => defaultUpdate(row, val, 'pharmacyName'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'licenseNumber',
      title: 'N° licence',
      icon: Building,
      editType: 'text',
      onSave: (row, val) => defaultUpdate(row, val, 'licenseNumber'),
    }),
  );

  columns.push(
    createBadgeColumn({
      accessorKey: 'isVerified',
      title: 'Vérifié',
      getColor: (value) => (value ? 'default' : 'secondary'),
      getLabel: (value) => (value ? 'Vérifié' : 'En attente'),
    }),
  );

  return columns;
}
