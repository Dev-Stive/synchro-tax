'use client';

import { useState, type FormEvent } from 'react';
import { Plus, CheckCircle2 } from 'lucide-react';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';

type DeclarationKind = 'fiscal' | 'cnps';

export function DeclarationCreateDialog({ kind }: { kind: DeclarationKind }) {
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState(false);
  const isCnps = kind === 'cnps';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreated(true);
  }

  function close(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setCreated(false);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="h-10 gap-2 px-4 text-sm">
        <Plus className="size-4" />
        Nouvelle déclaration {isCnps ? 'CNPS' : 'fiscale'}
      </Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="rounded-2xl sm:max-w-xl">
          {created ? (
            <>
              <DialogHeader>
                <div className="mb-2 inline-flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <CheckCircle2 className="size-5" />
                </div>
                <DialogTitle>Dossier de démonstration créé</DialogTitle>
                <DialogDescription>
                  Le formulaire a été validé en mode démonstration. Aucun dépôt officiel n’a été
                  effectué.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button onClick={() => close(false)}>Terminer</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Nouvelle déclaration {isCnps ? 'CNPS' : 'fiscale'}</DialogTitle>
                <DialogDescription>
                  {isCnps
                    ? 'Créez un dossier fictif lié à une période de paie.'
                    : 'Créez un dossier fiscal fictif à partir d’une obligation.'}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={submit} className="space-y-4">
                {isCnps ? (
                  <label className="block space-y-1.5 text-sm font-medium">
                    Organisation employeur
                    <input
                      required
                      defaultValue="Entreprise de démonstration"
                      className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                    />
                  </label>
                ) : (
                  <label className="block space-y-1.5 text-sm font-medium">
                    Type de déclaration
                    <select
                      required
                      defaultValue=""
                      className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                    >
                      <option value="" disabled>
                        Sélectionner une obligation
                      </option>
                      <option>TVA — déclaration mensuelle</option>
                      <option>Retenue à la source</option>
                      <option>Impôt sur les sociétés</option>
                      <option>Contribution des patentes</option>
                    </select>
                  </label>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-sm font-medium">
                    Période
                    <input
                      required
                      placeholder={isCnps ? 'Ex. Novembre 2026' : 'Ex. Novembre 2026'}
                      className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                    />
                  </label>
                  {isCnps ? (
                    <label className="block space-y-1.5 text-sm font-medium">
                      Période de paie liée
                      <input
                        required
                        placeholder="Ex. Paie de novembre 2026"
                        className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                      />
                    </label>
                  ) : (
                    <label className="block space-y-1.5 text-sm font-medium">
                      Montant estimé (XAF)
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                      />
                    </label>
                  )}
                </div>
                <p className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                  Données fictives de démonstration.{' '}
                  {isCnps
                    ? 'Les taux et cotisations CNPS restent à valider.'
                    : 'Le montant saisi ne constitue pas un calcul fiscal officiel.'}{' '}
                  Aucun envoi à l’administration ne sera réalisé.
                </p>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => close(false)}>
                    Annuler
                  </Button>
                  <Button type="submit">Créer le dossier</Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
