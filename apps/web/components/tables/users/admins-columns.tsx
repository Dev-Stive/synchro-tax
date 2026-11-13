/* eslint-disable @typescript-eslint/no-explicit-any */
// src/components/tables/users/admins-columns.tsx

/**
 * @module tables/users/admins-columns
 * @description Colonnes pour le tableau des administrateurs (Admin)
 * @author Stive Junior
 * @version 1.0.0
 */

import type { ColumnDef } from '@tanstack/react-table';
import { Settings, Key, User as UserIcon, Mail, Phone } from 'lucide-react';
import type { Admin } from '@/types/models';
import { createEditableColumn, createAvatarColumn } from '@/components/tables/factory';
import { emailSchema, nameSchema, phoneSchema } from '@/lib/validators/base.validator';

export interface AdminColumnsOptions {
  onUpdateAdmin?: (admin: Admin, updates: Partial<Admin>) => Promise<void>;
}

export function getAdminColumns({ onUpdateAdmin }: AdminColumnsOptions = {}): ColumnDef<Admin>[] {
  const defaultUpdate = async (row: Admin, value: any, field: keyof Admin) => {
    if (onUpdateAdmin) await onUpdateAdmin(row, { [field]: value });
    else console.warn(`Aucun gestionnaire pour ${String(field)}`);
  };

  const columns: ColumnDef<Admin>[] = [];

  columns.push(
    createAvatarColumn({
      accessorKey: 'lastName',
      title: 'Avatar',
      getInitials: (a) => `${a.firstName[0]}${a.lastName[0]}`,
      getAvatarUrl: (a) => a.avatarUrl,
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
      title: 'Département',
      icon: Settings,
      editType: 'text',
      onSave: (row, val) => defaultUpdate(row, val, 'department'),
    }),
  );

  columns.push(
    createEditableColumn({
      accessorKey: 'permissions',
      title: 'Permissions',
      icon: Key,
      editType: 'textarea',
      placeholder: 'JSON des permissions',
      onSave: (row, val) => defaultUpdate(row, val, 'permissions'),
    }),
  );

  return columns;
}
