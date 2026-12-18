/**
 * Rôle : Publier / dépublier l'organisation sur la marketplace, choisir la
 * mise en avant et l'ordre d'affichage.
 *
 * Client Component.
 *
 * Migration d'origine : 0024
 */

'use client';

import { useState } from 'react';
import { publishMarketplace } from '@/features/organizations/branding/api';
import { FormSubmitButton } from '@/components/form/form-submit-button';

interface Props {
  params: { locale: string; organizationId: string };
}

export default function MarketplaceSettingsPage({ params }: Props) {
  const [publish, setPublish] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await publishMarketplace(params.organizationId, {
        publish,
        isFeatured: featured,
        sortOrder,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">Marketplace</h1>
      <form onSubmit={submit} className="space-y-4">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
          <span>Publier sur la marketplace publique</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
          />
          <span>Mettre en avant (affichage prioritaire)</span>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Ordre d&apos;affichage</span>
          <input
            type="number"
            min={0}
            max={32767}
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="mt-1 w-32 rounded-md border p-2"
          />
        </label>
        {error && <p className="text-error text-sm">{error}</p>}
        <FormSubmitButton
          type="submit"
          isPending={saving}
          pendingLabel="Enregistrement…"
          className="h-auto rounded-md px-4 py-2 text-sm"
        >
          Enregistrer
        </FormSubmitButton>
      </form>
    </div>
  );
}
