/**
 * Rôle : Page de configuration du branding (logo, cover, site, thème,
 * hero de connexion) + aperçu live.
 *
 * Client Component — l'aperçu du thème doit être interactif.
 *
 * Migration d'origine : 0024
 */

'use client';

import { useState } from 'react';
import { updateBranding, type BrandingPatch } from '@/features/organizations/branding/api';

interface Props {
  params: { locale: string; organizationId: string };
}

export default function BrandingPage({ params }: Props) {
  const [state, setState] = useState<BrandingPatch>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateBranding(params.organizationId, state);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const theme = state.theme ?? {};

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">Branding</h1>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Slug (URL-safe)</span>
          <input
            type="text"
            defaultValue={state.slug}
            onChange={(e) => setState({ ...state, slug: e.target.value })}
            className="mt-1 w-full rounded-md border p-2"
            placeholder="acme-cm"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">URL logo</span>
          <input
            type="url"
            onChange={(e) => setState({ ...state, logoUrl: e.target.value })}
            className="mt-1 w-full rounded-md border p-2"
            placeholder="https://…"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">URL cover</span>
          <input
            type="url"
            onChange={(e) => setState({ ...state, coverUrl: e.target.value })}
            className="mt-1 w-full rounded-md border p-2"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Hero text (connexion)</span>
          <input
            type="text"
            maxLength={300}
            onChange={(e) => setState({ ...state, loginHeroText: e.target.value })}
            className="mt-1 w-full rounded-md border p-2"
          />
        </label>
        <fieldset className="rounded-md border p-4">
          <legend className="px-2 text-sm font-medium">Thème</legend>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="text-xs">Couleur primaire</span>
              <input
                type="color"
                value={theme.primaryColor ?? '#2563eb'}
                onChange={(e) =>
                  setState({ ...state, theme: { ...theme, primaryColor: e.target.value } })
                }
                className="mt-1 block h-10 w-full"
              />
            </label>
            <label>
              <span className="text-xs">Radius</span>
              <select
                value={theme.borderRadius ?? 'md'}
                onChange={(e) =>
                  setState({
                    ...state,
                    theme: { ...theme, borderRadius: e.target.value as 'none' },
                  })
                }
                className="mt-1 w-full rounded-md border p-2"
              >
                <option value="none">Aucun</option>
                <option value="sm">Petit</option>
                <option value="md">Moyen</option>
                <option value="lg">Grand</option>
                <option value="full">Complet</option>
              </select>
            </label>
          </div>
        </fieldset>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="bg-primary text-primary-foreground rounded-md px-4 py-2 disabled:opacity-50"
        >
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>
    </div>
  );
}
