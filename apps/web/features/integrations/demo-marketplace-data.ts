import type { LucideIcon } from 'lucide-react';
import {
  BellRing,
  BookOpenCheck,
  BriefcaseBusiness,
  Calculator,
  CreditCard,
  PackageCheck,
  Receipt,
  Users,
} from 'lucide-react';

export type DemoAppCategory =
  'accounting' | 'invoicing' | 'payroll' | 'sales' | 'payments' | 'communication';
export type DemoApp = {
  id: string;
  code: string;
  name: string;
  developerName: string;
  summary: string;
  description: string;
  category: DemoAppCategory;
  categoryLabel: string;
  kind: 'connector' | 'extension' | 'custom';
  version: string;
  price: number;
  billingInterval: 'monthly' | 'annual';
  trialDays: number;
  badge: string;
  features: string[];
  icon: LucideIcon;
  featured?: boolean;
};

export const demoAppCategories: { id: 'all' | DemoAppCategory; label: string }[] = [
  { id: 'all', label: 'Toutes les applications' },
  { id: 'accounting', label: 'Comptabilité' },
  { id: 'invoicing', label: 'Facturation' },
  { id: 'payroll', label: 'Paie & RH' },
  { id: 'sales', label: 'Ventes & stocks' },
  { id: 'payments', label: 'Paiements' },
  { id: 'communication', label: 'Communication' },
];

/** Fiches et offres entièrement fictives pour présenter le modèle de boutique SaaS. */
export const demoApps: DemoApp[] = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    code: 'comptacemac-cloud',
    name: 'ComptaCEMAC Cloud',
    developerName: 'Équipe partenaire · démo',
    summary: 'Centralisez vos écritures et suivez vos indicateurs comptables.',
    description:
      'Une extension fictive pour illustrer la connexion d’un logiciel comptable à l’espace GUC : synchronisation des journaux, consultation de la balance et suivi mensuel.',
    category: 'accounting',
    categoryLabel: 'Comptabilité & finance',
    kind: 'connector',
    version: '2.4.0',
    price: 12500,
    billingInterval: 'monthly',
    trialDays: 14,
    badge: 'Partenaire',
    features: [
      'Synchronisation des écritures',
      'Balance par période',
      'Essai de démonstration · 14 jours',
    ],
    icon: Calculator,
    featured: true,
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    code: 'sif-facture-plus',
    name: 'SIF Facture Plus',
    developerName: 'Équipe partenaire · démo',
    summary: 'Préparez et gérez vos factures depuis votre outil de vente.',
    description:
      'Fiche de catalogue illustrative. Toute compatibilité réglementaire, certification ou transmission officielle doit être confirmée auprès de l’éditeur et de l’autorité compétente.',
    category: 'invoicing',
    categoryLabel: 'Facturation',
    kind: 'extension',
    version: '1.8.2',
    price: 18000,
    billingInterval: 'monthly',
    trialDays: 0,
    badge: 'Populaire',
    features: ['Catalogue synchronisé', 'Export PDF', 'Suivi des règlements'],
    icon: Receipt,
    featured: true,
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    code: 'paie-rh-starter',
    name: 'Paie & RH Starter',
    developerName: 'Équipe partenaire · démo',
    summary: 'Organisez vos périodes de paie et vos dossiers salariés.',
    description:
      'Exemple de service SaaS de paie relié à l’organisation. Les calculs, taux et transmissions sociales ne sont pas activés dans cette démonstration.',
    category: 'payroll',
    categoryLabel: 'Paie & ressources humaines',
    kind: 'connector',
    version: '3.1.0',
    price: 28000,
    billingInterval: 'monthly',
    trialDays: 7,
    badge: 'Essai disponible',
    features: ['Gestion des périodes', 'Répertoire salarié', 'Récapitulatifs de paie fictifs'],
    icon: Users,
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    code: 'stockpilot',
    name: 'StockPilot',
    developerName: 'Équipe partenaire · démo',
    summary: 'Gardez une vue claire sur les articles et les mouvements de stock.',
    description:
      'Application de gestion commerciale et de stock présentée à titre d’exemple dans la boutique GUC.',
    category: 'sales',
    categoryLabel: 'Ventes & stocks',
    kind: 'connector',
    version: '4.0.1',
    price: 32500,
    billingInterval: 'monthly',
    trialDays: 14,
    badge: 'Partenaire',
    features: ['Plusieurs dépôts', 'Alertes de stock bas', 'Catalogue relié aux ventes'],
    icon: PackageCheck,
  },
  {
    id: '70000000-0000-4000-8000-000000000005',
    code: 'mobile-money-bridge',
    name: 'Mobile Money Bridge',
    developerName: 'Équipe partenaire · démo',
    summary: 'Rapprochez vos encaissements mobiles et vos factures.',
    description:
      'Connecteur de paiement fictif destiné à illustrer une souscription avec activation contrôlée. Aucun compte de paiement réel n’est connecté.',
    category: 'payments',
    categoryLabel: 'Paiements',
    kind: 'connector',
    version: '1.2.0',
    price: 9500,
    billingInterval: 'monthly',
    trialDays: 0,
    badge: 'Nouveau',
    features: ['Import des transactions', 'Rapprochement assisté', 'Mode démonstration uniquement'],
    icon: CreditCard,
  },
  {
    id: '70000000-0000-4000-8000-000000000006',
    code: 'guc-notifications',
    name: 'Alertes & Rappels',
    developerName: 'GUC · démo',
    summary: 'Regroupez les rappels opérationnels de votre organisation.',
    description:
      'Extension fictive pour illustrer des notifications par e-mail et dans l’application. Les envois réels sont désactivés.',
    category: 'communication',
    categoryLabel: 'Communication',
    kind: 'extension',
    version: '1.0.3',
    price: 5000,
    billingInterval: 'monthly',
    trialDays: 0,
    badge: 'Extension GUC',
    features: [
      'Rappels configurables',
      'Préférences par utilisateur',
      'Aucun message externe envoyé',
    ],
    icon: BellRing,
  },
  {
    id: '70000000-0000-4000-8000-000000000007',
    code: 'ohada-guides',
    name: 'Guides OHADA',
    developerName: 'GUC · démo',
    summary: 'Retrouvez des ressources de prise en main et des repères comptables.',
    description:
      'Bibliothèque illustrative de ressources pédagogiques. Elle ne constitue pas un conseil comptable ou juridique.',
    category: 'accounting',
    categoryLabel: 'Ressources & comptabilité',
    kind: 'extension',
    version: '1.1.0',
    price: 0,
    billingInterval: 'monthly',
    trialDays: 0,
    badge: 'Gratuit',
    features: ['Guides de démarrage', 'Ressources classées', 'Accès gratuit'],
    icon: BookOpenCheck,
  },
  {
    id: '70000000-0000-4000-8000-000000000008',
    code: 'crm-relations',
    name: 'Relations Clients',
    developerName: 'Équipe partenaire · démo',
    summary: 'Suivez vos contacts, devis et prochaines relances.',
    description:
      'CRM de démonstration avec espace client fictif et suivi d’activité. Aucune donnée n’est partagée avec un éditeur.',
    category: 'sales',
    categoryLabel: 'Ventes & relation client',
    kind: 'connector',
    version: '2.0.0',
    price: 22000,
    billingInterval: 'monthly',
    trialDays: 14,
    badge: 'Essai disponible',
    features: ['Contacts et entreprises', 'Suivi des devis', 'Rappels commerciaux'],
    icon: BriefcaseBusiness,
  },
];

export type DemoAppSubscription = {
  id: string;
  appId: string;
  planName: string;
  amount: number;
  currency: 'XAF';
  billingInterval: 'monthly' | 'annual';
  subscriptionStatus: 'pending' | 'active' | 'cancelled' | 'expired';
  installationStatus: 'pending' | 'active' | 'suspended' | 'uninstalled';
  version: string;
  startedAt: string | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelledAt: string | null;
  billingReference: string | null;
  grantedScopes: string[];
};

export const demoAppSubscriptions: DemoAppSubscription[] = [
  {
    id: '80000000-0000-4000-8000-000000000001',
    appId: '70000000-0000-4000-8000-000000000001',
    planName: 'Essentiel',
    amount: 12500,
    currency: 'XAF',
    billingInterval: 'monthly',
    subscriptionStatus: 'active',
    installationStatus: 'active',
    version: '2.4.0',
    startedAt: '2026-10-01',
    trialEndsAt: '2026-10-15',
    currentPeriodEnd: '2026-12-01',
    cancelledAt: null,
    billingReference: 'DEMO-SUB-2026-001',
    grantedScopes: ['read_accounting_entries', 'read_accounting_reports'],
  },
  {
    id: '80000000-0000-4000-8000-000000000002',
    appId: '70000000-0000-4000-8000-000000000006',
    planName: 'Gratuit',
    amount: 0,
    currency: 'XAF',
    billingInterval: 'monthly',
    subscriptionStatus: 'active',
    installationStatus: 'active',
    version: '1.0.3',
    startedAt: '2026-11-05',
    trialEndsAt: null,
    currentPeriodEnd: '2026-12-05',
    cancelledAt: null,
    billingReference: null,
    grantedScopes: ['read_notifications'],
  },
  {
    id: '80000000-0000-4000-8000-000000000003',
    appId: '70000000-0000-4000-8000-000000000002',
    planName: 'Mensuel',
    amount: 18000,
    currency: 'XAF',
    billingInterval: 'monthly',
    subscriptionStatus: 'pending',
    installationStatus: 'pending',
    version: '1.8.2',
    startedAt: null,
    trialEndsAt: null,
    currentPeriodEnd: null,
    cancelledAt: null,
    billingReference: 'DEMO-PENDING-003',
    grantedScopes: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000004',
    appId: '70000000-0000-4000-8000-000000000004',
    planName: 'Mensuel',
    amount: 32500,
    currency: 'XAF',
    billingInterval: 'monthly',
    subscriptionStatus: 'cancelled',
    installationStatus: 'uninstalled',
    version: '4.0.1',
    startedAt: '2026-09-01',
    trialEndsAt: null,
    currentPeriodEnd: '2026-10-01',
    cancelledAt: '2026-09-20',
    billingReference: 'DEMO-CANCELLED-004',
    grantedScopes: ['read_catalog_items'],
  },
];

const demoSubscriptionsStorageKey = 'guc:demo-app-subscriptions:v1';
let demoSubscriptionSnapshot = demoAppSubscriptions;
const demoSubscriptionListeners = new Set<() => void>();

function getStoredDemoSubscriptions(): DemoAppSubscription[] {
  if (typeof window === 'undefined') return demoAppSubscriptions;
  try {
    const stored = window.localStorage.getItem(demoSubscriptionsStorageKey);
    if (!stored) return demoAppSubscriptions;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? (parsed as DemoAppSubscription[]) : demoAppSubscriptions;
  } catch {
    return demoAppSubscriptions;
  }
}

function notifyDemoSubscriptionListeners() {
  demoSubscriptionListeners.forEach((listener) => listener());
}

export function subscribeToDemoAppSubscriptions(listener: () => void) {
  demoSubscriptionListeners.add(listener);
  if (typeof window !== 'undefined') {
    const storedSnapshot = getStoredDemoSubscriptions();
    const didChange = JSON.stringify(demoSubscriptionSnapshot) !== JSON.stringify(storedSnapshot);
    demoSubscriptionSnapshot = storedSnapshot;
    if (didChange) listener();
    const onStorage = (event: StorageEvent) => {
      if (event.key !== demoSubscriptionsStorageKey) return;
      demoSubscriptionSnapshot = getStoredDemoSubscriptions();
      notifyDemoSubscriptionListeners();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      demoSubscriptionListeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }
  return () => demoSubscriptionListeners.delete(listener);
}

export function getDemoAppSubscriptionsSnapshot() {
  return demoSubscriptionSnapshot;
}

export function getServerDemoAppSubscriptionsSnapshot() {
  return demoAppSubscriptions;
}

/** Local-only storage shared by the demo app store and the organization's apps page. */
export function readDemoAppSubscriptions(): DemoAppSubscription[] {
  return getStoredDemoSubscriptions();
}

export function addDemoAppSubscription(subscription: DemoAppSubscription): DemoAppSubscription[] {
  const current = readDemoAppSubscriptions();
  const next = [
    ...current.filter(
      (entry) =>
        entry.appId !== subscription.appId ||
        !['active', 'pending'].includes(entry.subscriptionStatus),
    ),
    subscription,
  ];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(demoSubscriptionsStorageKey, JSON.stringify(next));
    } catch {
      // The current page still updates in memory if browser storage is unavailable.
    }
  }
  demoSubscriptionSnapshot = next;
  notifyDemoSubscriptionListeners();
  return next;
}
