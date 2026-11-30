'use client';

import { useState } from 'react';
import { CheckCircle2, CircleAlert, FileCheck2, Send } from 'lucide-react';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { declarationStatusLabels, type DemoDeclaration } from '@/features/declarations/demo-data';

type Status = DemoDeclaration['status'];

const statusStyles: Record<Status, string> = {
  draft: 'bg-muted text-muted-foreground',
  prepared: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  awaiting_review: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  ready: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400',
  submitting: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  submitted: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  accepted: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  rejected: 'bg-red-500/10 text-red-700 dark:text-red-400',
  error: 'bg-red-500/10 text-red-700 dark:text-red-400',
  cancelled: 'bg-muted text-muted-foreground',
};

function getAction(
  status: Status,
): { label: string; next: Status; title: string; description: string; confirm: string } | null {
  if (status === 'draft')
    return {
      label: 'Préparer le dossier',
      next: 'prepared',
      title: 'Préparer la déclaration',
      description: 'Le dossier passera au statut « Préparée » dans cette démonstration.',
      confirm: 'Marquer comme préparée',
    };
  if (status === 'awaiting_review')
    return {
      label: 'Terminer la révision',
      next: 'ready',
      title: 'Valider la révision',
      description:
        'La revue sera marquée comme terminée et le dossier sera prêt pour une transmission simulée.',
      confirm: 'Marquer comme prêt',
    };
  if (status === 'prepared' || status === 'ready' || status === 'error' || status === 'rejected')
    return {
      label: status === 'rejected' ? 'Corriger et transmettre' : 'Transmettre en simulation',
      next: 'submitted',
      title: 'Confirmer la transmission simulée',
      description:
        'Cette action met à jour le statut de démonstration uniquement. Aucun portail fiscal ou CNPS ne sera contacté.',
      confirm: 'Confirmer la simulation',
    };
  return null;
}

export function DeclarationDemoAction({ declaration }: { declaration: DemoDeclaration }) {
  const [status, setStatus] = useState<Status>(declaration.status);
  const [open, setOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const action = getAction(status);
  const label =
    declaration.cnpsDemo && status === 'submitted'
      ? 'Transmise (simulation)'
      : declaration.cnpsDemo && status === 'accepted'
        ? 'Acceptée (simulation)'
        : declarationStatusLabels[status];

  function confirmAction() {
    if (!action) return;
    setStatus(action.next);
    setCompleted(true);
  }

  return (
    <>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${statusStyles[status]}`}
        aria-live="polite"
      >
        {status === 'accepted' ? (
          <CheckCircle2 className="size-4" />
        ) : status === 'rejected' || status === 'error' ? (
          <CircleAlert className="size-4" />
        ) : (
          <FileCheck2 className="size-4" />
        )}
        {label}
      </span>
      {action ? (
        <Button
          onClick={() => {
            setCompleted(false);
            setOpen(true);
          }}
          className="gap-2"
        >
          <Send className="size-4" />
          {action.label}
        </Button>
      ) : (
        <Button variant="outline" disabled>
          {status === 'accepted'
            ? 'Dossier finalisé'
            : status === 'cancelled'
              ? 'Dossier annulé'
              : 'En attente de confirmation'}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{completed ? 'Action enregistrée' : action?.title}</DialogTitle>
            <DialogDescription>
              {completed
                ? `Le dossier est maintenant « ${declarationStatusLabels[status]} » dans cette démonstration.`
                : action?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300">
            {declaration.cnpsDemo
              ? 'Données CNPS fictives : aucun calcul légal, paiement ou dépôt réel.'
              : 'Données fiscales de démonstration : aucun dépôt réel auprès de l’administration.'}
          </div>
          <DialogFooter>
            {completed ? (
              <Button onClick={() => setOpen(false)}>Fermer</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Annuler
                </Button>
                <Button onClick={confirmAction}>{action?.confirm}</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
