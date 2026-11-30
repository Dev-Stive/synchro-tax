export const demoMonthlyCashflow = [
  { month: 'Mai', income: 2400000, expense: 1800000 },
  { month: 'Juin', income: 2600000, expense: 2000000 },
  { month: 'Juil.', income: 2300000, expense: 2200000 },
  { month: 'Aout', income: 2900000, expense: 2300000 },
  { month: 'Sept.', income: 2500000, expense: 2100000 },
  { month: 'Oct.', income: 2900000, expense: 2200000 },
];

export const demoTrialBalance = [
  { number: '401', label: 'Fournisseurs', kind: 'Passif', debit: 2100000, credit: 4900000 },
  { number: '411', label: 'Clients', kind: 'Actif', debit: 2100000, credit: 1500000 },
  { number: '521', label: 'Banques', kind: 'Actif', debit: 8900000, credit: 5700000 },
  { number: '571', label: 'Caisse', kind: 'Actif', debit: 2400000, credit: 400000 },
  { number: '606', label: 'Achats non stockes', kind: 'Charge', debit: 2100000, credit: 1500000 },
  {
    number: '701',
    label: 'Ventes de prestations de services',
    kind: 'Produit',
    debit: 800000,
    credit: 4400000,
  },
];

export function formatReportMoney(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} XAF`;
}
