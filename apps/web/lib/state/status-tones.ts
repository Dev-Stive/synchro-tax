/**
 * Rôle : Mapping statut → ton visuel (neutral/success/warning/danger/info) + libellé français. Jamais de couleur seule — toujours ton + texte + icône.
 *
 * À implémenter :
 *   - export const STATUS_TONES: Record<string, {tone, label, icon}>
 *   - export function statusTone(status: string): {tone, label, icon}
 */
/**
 * Mapping statut métier → ton visuel + libellé + icône.
 *
 * RÈGLE : jamais de couleur seule — toujours ton + libellé + icône
 * (accessibilité daltoniens + WCAG AA).
 */

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface StatusToneDefinition {
  tone: StatusTone;
  label: string;
  /** Nom d'icône Lucide (ex: 'CheckCircle2'). */
  icon: string;
}

const STATUS_TONES: Record<string, StatusToneDefinition> = {
  // Comptabilité
  draft: { tone: 'neutral', label: 'Brouillon', icon: 'FileEdit' },
  validated: { tone: 'success', label: 'Validée', icon: 'CheckCircle2' },
  corrected: { tone: 'warning', label: 'Corrigée', icon: 'Pencil' },
  cancelled: { tone: 'danger', label: 'Annulée', icon: 'XCircle' },
  // Factures
  issued: { tone: 'info', label: 'Émise', icon: 'Send' },
  paid: { tone: 'success', label: 'Payée', icon: 'CheckCircle2' },
  overdue: { tone: 'danger', label: 'En retard', icon: 'AlertTriangle' },
  // Déclarations
  prepared: { tone: 'info', label: 'Préparée', icon: 'FileText' },
  awaiting_review: { tone: 'warning', label: 'En attente de revue', icon: 'Clock' },
  ready: { tone: 'info', label: 'Prête', icon: 'CheckCheck' },
  submitting: { tone: 'warning', label: "En cours d'envoi", icon: 'Loader' },
  submitted: { tone: 'info', label: 'Envoyée', icon: 'Send' },
  accepted: { tone: 'success', label: 'Acceptée', icon: 'CheckCircle2' },
  rejected: { tone: 'danger', label: 'Rejetée', icon: 'XCircle' },
  error: { tone: 'danger', label: 'Erreur', icon: 'AlertCircle' },
  // Obligations
  open: { tone: 'warning', label: 'À traiter', icon: 'AlertCircle' },
  completed: { tone: 'success', label: 'Complétée', icon: 'CheckCircle2' },
  waived: { tone: 'neutral', label: 'Dispensée', icon: 'MinusCircle' },
  // Paiements
  created: { tone: 'neutral', label: 'Créé', icon: 'PlusCircle' },
  pending: { tone: 'warning', label: 'En attente', icon: 'Clock' },
  succeeded: { tone: 'success', label: 'Réussi', icon: 'CheckCircle2' },
  failed: { tone: 'danger', label: 'Échoué', icon: 'XCircle' },
  expired: { tone: 'neutral', label: 'Expiré', icon: 'Clock' },
  refunded: { tone: 'info', label: 'Remboursé', icon: 'RotateCcw' },
};

/**
 * Retourne le ton visuel pour un statut.
 *
 * @param status Statut métier (ex: 'validated', 'paid')
 * @returns Ton + libellé + icône (fallback neutre si inconnu)
 */
export function statusTone(status: string): StatusToneDefinition {
  return (
    STATUS_TONES[status] ?? {
      tone: 'neutral',
      label: status,
      icon: 'Circle',
    }
  );
}

export { STATUS_TONES };
