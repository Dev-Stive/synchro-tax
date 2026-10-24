/**
 * Rôle : Affiche un montant formaté en chiffres tabulaires.
 *
 * Dépend de :
 *   - apps/web/lib/format/money.ts
 *
 * À implémenter :
 *   - export function MoneyAmount({ amount, currency })
 */
import { formatMoney } from '@/lib/format/money';
import { cn } from '@workspace/ui/lib/utils';

export interface MoneyAmountProps {
  amount: string;
  currency?: string;
  className?: string;
}

/** Affiche un montant formaté en chiffres tabulaires. */
export function MoneyAmount({ amount, currency = 'XAF', className }: MoneyAmountProps) {
  return <span className={cn('tabular-nums', className)}>{formatMoney(amount, currency)}</span>;
}
