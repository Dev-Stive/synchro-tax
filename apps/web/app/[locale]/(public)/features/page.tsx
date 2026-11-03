import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Cloud,
  Database,
  FileCheck2,
  FileText,
  Fingerprint,
  Landmark,
  LockKeyhole,
  Menu,
  Network,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  Users,
  WalletCards,
  Workflow,
  X,
  XCircle,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  DesktopLanguageSwitcher,
  MobileLanguageSwitcher,
} from '@/components/layout/mobile-language-switcher';

type Module = {
  id: string;
  number: string;
  category: string;
  title: string;
  description: string;
  benefits: { title: string; description: string }[];
  tags: string[];
  icon: LucideIcon;
  preview: 'accounting' | 'invoice' | 'declarations' | 'payments' | 'vault' | 'marketplace';
};

const MODULES: Module[] = [
  {
    id: 'module-comptabilite',
    number: '01',
    category: 'SYSCOHADA & fiscalité d’entreprise',
    title: 'Comptabilité & DSF OHADA révisé',
    description:
      'Gérez vos écritures selon le plan comptable SYSCOHADA et préparez votre Déclaration Statistique et Fiscale (DSF) au format attendu par l’administration.',
    benefits: [
      {
        title: 'Contrôles de cohérence',
        description: 'Repérez les déséquilibres avant de préparer votre déclaration.',
      },
      {
        title: 'Historique des écritures',
        description: 'Retrouvez les opérations et les justificatifs associés.',
      },
      {
        title: 'Export DSF',
        description: 'Préparez un fichier de déclaration structuré à transmettre.',
      },
    ],
    tags: ['SYSCOHADA', 'Export DSF', 'Journal comptable'],
    icon: FileText,
    preview: 'accounting',
  },
  {
    id: 'module-facturation',
    number: '02',
    category: 'Système intégré de facturation',
    title: 'Facturation électronique normalisée (SIF-DGI)',
    description:
      'Émettez des factures normalisées avec les informations fiscales requises et un aperçu du timbre numérique. Les exemples ci-dessous sont des données de démonstration.',
    benefits: [
      {
        title: 'Factures centralisées',
        description: 'Consultez les documents émis depuis un espace unique.',
      },
      {
        title: 'Informations structurées',
        description: 'Retrouvez les montants, taxes et références au même endroit.',
      },
      {
        title: 'Suivi des documents',
        description: 'Visualisez le statut de chaque facture de démonstration.',
      },
    ],
    tags: ['Facturation SIF', 'QR code', 'Suivi des factures'],
    icon: Receipt,
    preview: 'invoice',
  },
  {
    id: 'module-teledeclarations',
    number: '03',
    category: 'Obligations périodiques & sociales',
    title: 'Télé-déclarations fiscales & sociales unifiées',
    description:
      'Retrouvez vos principales échéances fiscales et sociales dans un même espace : TVA, acomptes d’impôt sur les sociétés et déclarations sociales.',
    benefits: [
      {
        title: 'Calendrier des échéances',
        description: 'Visualisez les dates importantes de votre période fiscale.',
      },
      {
        title: 'Dossiers regroupés',
        description: 'Consultez les déclarations fiscales et sociales au même endroit.',
      },
      {
        title: 'Statut de suivi',
        description: 'Repérez rapidement les éléments à préparer ou à vérifier.',
      },
    ],
    tags: ['TVA', 'Impôt sur les sociétés', 'Déclarations sociales'],
    icon: CalendarDays,
    preview: 'declarations',
  },
  {
    id: 'module-telepaiement',
    number: '04',
    category: 'Règlements & encaissements',
    title: 'Règlements & télépaiement',
    description:
      'Consultez les options de règlement disponibles et gardez une trace des paiements associés à vos démarches fiscales.',
    benefits: [
      {
        title: 'Suivi des opérations',
        description: 'Retrouvez les références et le statut des règlements.',
      },
      {
        title: 'Justificatifs accessibles',
        description: 'Consultez les reçus liés aux paiements de démonstration.',
      },
      {
        title: 'Canaux de paiement',
        description: 'Visualisez les moyens de paiement présentés par le GUC.',
      },
    ],
    tags: ['BEAC SYGMA', 'Mobile Money', 'Justificatifs'],
    icon: WalletCards,
    preview: 'payments',
  },
  {
    id: 'module-quitus',
    number: '05',
    category: 'Quitus fiscal & documents',
    title: 'Coffre-fort électronique & attestation de non-redevance',
    description:
      'Centralisez les principaux documents liés à votre espace fiscal et consultez l’état de votre attestation de non-redevance (ANR).',
    benefits: [
      {
        title: 'Documents regroupés',
        description: 'Accédez aux attestations et justificatifs depuis votre espace.',
      },
      {
        title: 'État de l’attestation',
        description: 'Consultez la période de validité indiquée sur votre ANR.',
      },
      {
        title: 'Accès simplifié',
        description: 'Retrouvez les informations nécessaires à vos démarches.',
      },
    ],
    tags: ['Attestation ANR', 'Documents fiscaux', 'Coffre-fort'],
    icon: ShieldCheck,
    preview: 'vault',
  },
  {
    id: 'module-marketplace',
    number: '06',
    category: 'Interopérabilité & outils de gestion',
    title: 'Écosystème modulaire SaaS & marketplace',
    description:
      'Découvrez des outils de gestion susceptibles de s’intégrer à votre activité : comptabilité, stocks, paie et relation client.',
    benefits: [
      {
        title: 'Catalogue de solutions',
        description: 'Parcourez des logiciels présentés dans la marketplace.',
      },
      {
        title: 'Outils complémentaires',
        description: 'Choisissez des solutions adaptées aux besoins de votre entreprise.',
      },
      {
        title: 'Écosystème connecté',
        description: 'Consultez les informations disponibles sur chaque éditeur.',
      },
    ],
    tags: ['Comptabilité', 'Gestion des stocks', 'Paie & RH'],
    icon: Workflow,
    preview: 'marketplace',
  },
];

const METRICS = [
  { icon: Clock3, value: '5 min', label: 'Dépôt DSF certifié*' },
  { icon: QrCode, value: '100%', label: 'Factures SIF traçables*' },
  { icon: LockKeyhole, value: '10 ans', label: 'Archivage selon le cadre prévu*' },
  { icon: Network, value: '120+', label: 'Solutions dans le catalogue*' },
];

const COMPARISON = [
  {
    criterion: 'Préparation d’une déclaration',
    classic: 'Documents et saisies dispersés',
    guc: 'Un espace pour suivre vos démarches',
  },
  {
    criterion: 'Suivi des justificatifs',
    classic: 'Recherche dans plusieurs dossiers',
    guc: 'Documents regroupés dans votre espace',
  },
  {
    criterion: 'Échéances fiscales',
    classic: 'Suivi manuel des dates',
    guc: 'Vue centralisée des échéances',
  },
  {
    criterion: 'Historique des opérations',
    classic: 'Consultation auprès de plusieurs services',
    guc: 'Éléments liés à vos démarches accessibles au même endroit',
  },
  {
    criterion: 'Outils de gestion',
    classic: 'Logiciels utilisés séparément',
    guc: 'Catalogue de solutions de gestion consultable',
  },
];

function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto mb-8 max-w-3xl text-center md:mb-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00629f]">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#002546] sm:text-3xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#596b80] sm:text-base">
        {description}
      </p>
    </div>
  );
}

function DemoLabel() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#fff4df] px-2 py-1 text-[10px] font-semibold text-[#815b16]">
      <span className="size-1.5 rounded-full bg-[#d49a32]" />
      Données de démonstration
    </span>
  );
}

function ModulePreview({ preview }: { preview: Module['preview'] }) {
  if (preview === 'accounting') {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#e8edf4] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#002546] text-xs font-bold text-white">
              DSF
            </span>
            <div>
              <p className="text-sm font-semibold text-[#002546]">Générateur DSF</p>
              <p className="text-[11px] text-[#7890aa]">Exercice de démonstration</p>
            </div>
          </div>
          <DemoLabel />
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 rounded-lg bg-[#eff4ff] p-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#596b80]">
              Grand livre
            </p>
            <p className="mt-1 text-sm font-semibold text-[#002546]">Équilibre vérifié</p>
          </div>
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-[#26734b]">
            <Check className="size-5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {[
            ['Classe 1 · Capitaux propres', '145 000 000 XAF'],
            ['Classe 2 · Immobilisations', '82 450 000 XAF'],
            ['Classe 3 · Stocks', '21 300 000 XAF'],
          ].map(([label, amount]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-3 border-b border-[#f0f3f8] py-2 text-xs"
            >
              <span className="text-[#596b80]">{label}</span>
              <span className="shrink-0 font-medium tabular-nums text-[#234871]">{amount}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[#f4f7fb] px-3 py-2.5">
          <span className="text-xs text-[#596b80]">État de préparation</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#26734b]">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Prêt à vérifier
          </span>
        </div>
      </div>
    );
  }

  if (preview === 'invoice') {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-5">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-[#eff4ff] p-3">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#00629f] text-xs font-bold text-white">
              SIF
            </span>
            <div>
              <p className="text-sm font-semibold text-[#002546]">Facture de démonstration</p>
              <p className="text-[11px] text-[#7890aa]">Référence F-2025-00482</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-[#26734b]">
            <span className="size-1.5 rounded-full bg-[#269b5a]" />
            Émise
          </span>
        </div>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#002546]">Cameroun Solutions SARL</p>
            <p className="mt-1 text-xs text-[#7890aa]">Document fictif · Douala</p>
          </div>
          <div className="flex size-14 items-center justify-center rounded-lg border border-[#e2e8f0] bg-[#f8f9ff] text-[#234871]">
            <QrCode className="size-9" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-4 space-y-2 rounded-lg bg-[#f4f7fb] p-3 text-xs">
          <div className="flex justify-between gap-3 text-[#596b80]">
            <span>Prestation de services</span>
            <span className="font-medium tabular-nums text-[#234871]">450 000 XAF</span>
          </div>
          <div className="flex justify-between gap-3 text-[#596b80]">
            <span>Taxes estimées</span>
            <span className="font-medium tabular-nums text-[#234871]">86 625 XAF</span>
          </div>
          <div className="flex justify-between gap-3 border-t border-[#e2e8f0] pt-2 font-semibold text-[#002546]">
            <span>Total indicatif</span>
            <span className="tabular-nums">536 625 XAF</span>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-2 text-[10px] text-[#596b80]">
          <Fingerprint className="size-4 shrink-0 text-[#00629f]" aria-hidden="true" />
          Aperçu visuel uniquement — aucune facture réelle n’est émise.
        </p>
      </div>
    );
  }

  if (preview === 'declarations') {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#e8edf4] pb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-5 text-[#00629f]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#002546]">Échéances fiscales</p>
              <p className="text-[11px] text-[#7890aa]">Calendrier de démonstration</p>
            </div>
          </div>
          <DemoLabel />
        </div>
        <div className="mt-3 space-y-2">
          {[
            { name: 'TVA · Déclaration mensuelle', due: '15 mars', status: 'À préparer' },
            { name: 'Acompte IS · 1er trimestre', due: '20 mars', status: 'À venir' },
            { name: 'Déclaration sociale', due: '25 mars', status: 'À venir' },
          ].map(({ name, due, status }, index) => (
            <div key={name} className="flex items-center gap-3 rounded-lg bg-[#f4f7fb] p-3">
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                  index === 0 ? 'bg-[#dce9ff] text-[#234871]' : 'bg-white text-[#7890aa]'
                }`}
              >
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#002546]">{name}</p>
                <p className="mt-1 text-[10px] text-[#7890aa]">Échéance : {due}</p>
              </div>
              <span className="shrink-0 rounded-md bg-white px-2 py-1 text-[10px] font-medium text-[#596b80]">
                {status}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#eff4ff] px-3 py-2.5 text-xs text-[#234871]">
          <CheckCircle2 className="size-4 shrink-0 text-[#00629f]" aria-hidden="true" />
          Vos échéances regroupées dans un seul espace.
        </div>
      </div>
    );
  }

  if (preview === 'payments') {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Banknote className="size-5 text-[#00629f]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#002546]">Moyens de règlement</p>
              <p className="text-[11px] text-[#7890aa]">Exemples présentés</p>
            </div>
          </div>
          <DemoLabel />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { icon: Landmark, name: 'BEAC', detail: 'Virement' },
            { icon: Smartphone, name: 'Orange', detail: 'Money' },
            { icon: Smartphone, name: 'MTN', detail: 'MoMo' },
          ].map(({ icon: Icon, name, detail }) => (
            <div
              key={name}
              className="flex flex-col items-center rounded-lg bg-[#eff4ff] px-2 py-3 text-center"
            >
              <Icon className="size-5 text-[#234871]" aria-hidden="true" />
              <span className="mt-2 text-xs font-semibold text-[#002546]">{name}</span>
              <span className="text-[10px] text-[#7890aa]">{detail}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg bg-[#f4f7fb] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#002546]">Reçu de démonstration</p>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#26734b]">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Exemple
            </span>
          </div>
          <div className="mt-3 grid gap-2 text-[11px] text-[#596b80] sm:grid-cols-2">
            <span>Référence : DEMO-2025-00491</span>
            <span>Montant : 125 000 XAF</span>
            <span>Statut : réglé (fictif)</span>
            <span>Justificatif : aperçu uniquement</span>
          </div>
        </div>
      </div>
    );
  }

  if (preview === 'vault') {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#e8edf4] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#dce9ff] text-[#234871]">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#002546]">Documents de l’espace</p>
              <p className="text-[11px] text-[#7890aa]">Aperçu de démonstration</p>
            </div>
          </div>
          <DemoLabel />
        </div>
        <div className="mt-3 rounded-lg border border-[#e2e8f0] bg-[#f4f7fb] p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-white text-[#00629f]">
                <FileCheck2 className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[#002546]">Attestation de non-redevance</p>
                <p className="mt-1 text-[10px] text-[#7890aa]">ANR-DEMO-2025-0142 · Exemple</p>
              </div>
            </div>
            <span className="rounded-md bg-[#e8f5ed] px-2 py-1 text-[10px] font-semibold text-[#26734b]">
              Valide*
            </span>
          </div>
        </div>
        <div className="mt-2 space-y-2">
          {[
            ['Déclaration fiscale', 'PDF · Démonstration'],
            ['Justificatif de paiement', 'PDF · Démonstration'],
          ].map(([name, meta]) => (
            <div
              key={name}
              className="flex items-center gap-2 rounded-lg border border-[#edf0f5] px-3 py-2.5"
            >
              <FileText className="size-4 shrink-0 text-[#7890aa]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#234871]">
                {name}
              </span>
              <span className="text-[10px] text-[#7890aa]">{meta}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-4 text-[#7890aa]">
          *État fictif affiché à titre d’illustration.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#e8edf4] pb-4">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-[#002546] text-white">
            <Cloud className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#002546]">Solutions de gestion</p>
            <p className="text-[11px] text-[#7890aa]">Catalogue de démonstration</p>
          </div>
        </div>
        <DemoLabel />
      </div>
      <div className="mt-3 space-y-2">
        {[
          { icon: Database, name: 'NovaBooks Cloud ERP', category: 'Comptabilité' },
          { icon: Building2, name: 'StockPilot Distribution', category: 'Stocks & logistique' },
          { icon: Users, name: 'ComptaCEMAC Mobile', category: 'Gestion simplifiée' },
        ].map(({ icon: Icon, name, category }) => (
          <div
            key={name}
            className="flex items-center gap-3 rounded-lg border border-[#e8edf4] p-3"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#dce9ff] text-[#234871]">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#002546]">{name}</p>
              <p className="mt-1 text-[10px] text-[#7890aa]">{category}</p>
            </div>
            <BadgeCheck
              className="size-4 shrink-0 text-[#00629f]"
              aria-label="Solution présentée"
            />
          </div>
        ))}
      </div>
      <Link
        href="/marketplace"
        className="mt-3 flex items-center justify-between rounded-lg bg-[#eff4ff] px-3 py-2.5 text-xs font-semibold text-[#234871] hover:bg-[#dce9ff]"
      >
        Parcourir la marketplace <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

function ModuleSection({ module, index }: { module: Module; index: number }) {
  const Icon = module.icon;
  const visualFirst = index % 2 === 1;

  const content = (
    <div className={`flex flex-col gap-4 ${visualFirst ? 'lg:order-2' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-[#dce9ff] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#234871]">
          Module {module.number}
        </span>
        <span className="text-[11px] text-[#7890aa]">· {module.category}</span>
      </div>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[#234871]">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <h2 className="text-xl font-bold leading-tight tracking-tight text-[#002546] sm:text-2xl">
          {module.title}
        </h2>
      </div>
      <p className="text-sm leading-6 text-[#596b80]">{module.description}</p>
      <div className="rounded-xl bg-[#eff4ff] p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#002546]">
          <BadgeCheck className="size-4 text-[#00629f]" aria-hidden="true" />
          Bénéfices pour votre organisation
        </h3>
        <ul className="mt-3 space-y-3">
          {module.benefits.map((benefit) => (
            <li key={benefit.title} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00629f]" aria-hidden="true" />
              <span className="text-xs leading-5 text-[#596b80]">
                <span className="font-semibold text-[#234871]">{benefit.title} :</span>{' '}
                {benefit.description}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        {module.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-[#e5eeff] px-3 py-1 text-[10px] font-semibold text-[#234871]"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );

  const visual = (
    <div className={`min-w-0 ${visualFirst ? 'lg:order-1' : ''}`}>
      <ModulePreview preview={module.preview} />
    </div>
  );

  return (
    <section
      id={module.id}
      key={module.id}
      className="grid scroll-mt-28 items-center gap-6 lg:grid-cols-2 lg:gap-10"
    >
      {visualFirst ? (
        <>
          {visual}
          {content}
        </>
      ) : (
        <>
          {content}
          {visual}
        </>
      )}
    </section>
  );
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-[#f8f9ff]/95 shadow-[0_1px_8px_rgba(18,59,99,0.06)] backdrop-blur-xl">
      <div className="mx-auto flex min-h-20 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-8">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3"
          aria-label="GUC Cameroun, accueil"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#002546] text-white">
            <Landmark className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-base font-bold tracking-tight text-[#002546]">
              GUC
              <span className="rounded bg-[#dce9ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#43474e]">
                MINFI / DGI
              </span>
            </span>
            <span className="hidden text-[11px] text-[#596b80] sm:block">
              Guichet Unique du Contribuable · Cameroun
            </span>
          </span>
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            Accueil
          </Link>
          <Link
            href="/about"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            À propos
          </Link>
          <Link
            href="/features"
            aria-current="page"
            className="rounded-lg bg-[#dce9ff] px-3 py-2 text-sm font-semibold text-[#002546]"
          >
            Fonctionnalités
          </Link>
          <Link
            href="/marketplace"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            Marketplace
          </Link>
          <Link
            href="/support"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            FAQ &amp; Contact
          </Link>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden lg:flex">
            <DesktopLanguageSwitcher href="/features" />
          </div>
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-[#002546] hover:bg-[#eff4ff] sm:inline-flex"
          >
            Se connecter
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-xl bg-[#00629f] px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#004a7a] sm:px-4 sm:text-sm"
          >
            Créer un compte
          </Link>
          <details className="group relative lg:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg border border-[#dce4ef] text-[#002546] [&::-webkit-details-marker]:hidden">
              <Menu className="size-5 group-open:hidden" aria-hidden="true" />
              <X className="hidden size-5 group-open:block" aria-hidden="true" />
              <span className="sr-only">Ouvrir le menu</span>
            </summary>
            <nav
              aria-label="Navigation mobile"
              className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-60 flex-col gap-1 rounded-xl border border-[#e2e8f0] bg-white p-2 shadow-lg"
            >
              <Link href="/" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                Accueil
              </Link>
              <Link href="/about" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                À propos
              </Link>
              <Link
                href="/features"
                aria-current="page"
                className="rounded-lg bg-[#eff4ff] px-3 py-2.5 text-sm font-semibold text-[#002546]"
              >
                Fonctionnalités
              </Link>
              <Link
                href="/marketplace"
                className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]"
              >
                Marketplace
              </Link>
              <Link href="/support" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                FAQ &amp; Contact
              </Link>
              <div className="my-1 border-t border-[#e2e8f0]" />
              <Link href="/login" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                Se connecter
              </Link>
              <MobileLanguageSwitcher href="/features" />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-[#eff4ff]">
          <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-[#76bbff]/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-32 top-1/3 size-[32rem] rounded-full bg-[#a6c9f9]/25 blur-3xl" />
          <div className="relative mx-auto max-w-[1440px] px-4 py-10 md:px-8 md:py-14">
            <nav
              aria-label="Fil d’Ariane"
              className="mb-7 flex items-center gap-2 text-xs text-[#596b80]"
            >
              <Link href="/" className="hover:text-[#00629f]">
                Accueil
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#002546]" aria-current="page">
                Fonctionnalités
              </span>
            </nav>
            <div className="max-w-4xl">
              <span className="inline-flex rounded-md bg-[#dce9ff] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#234871]">
                Fonctionnalités complètes de la suite GUC
              </span>
              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#002546] sm:text-4xl lg:text-[44px] lg:leading-[1.18]">
                Une suite intégrée d’outils fiscaux, comptables et commerciaux
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-6 text-[#596b80] sm:text-base sm:leading-7">
                Découvrez les services du Guichet Unique du Contribuable, conçus pour regrouper vos
                démarches administratives et vous aider à suivre vos obligations fiscales.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-[#596b80]">
                Accès rapide :
              </span>
              {MODULES.map((module) => (
                <a
                  key={module.id}
                  href={`#${module.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white px-3 py-1.5 text-[11px] font-medium text-[#234871] shadow-sm transition-colors hover:bg-[#002546] hover:text-white"
                >
                  <module.icon className="size-3.5" aria-hidden="true" />
                  {module.number === '01'
                    ? 'Comptabilité & DSF'
                    : module.number === '02'
                      ? 'Facturation SIF'
                      : module.number === '03'
                        ? 'Télé-déclarations'
                        : module.number === '04'
                          ? 'Télépaiement'
                          : module.number === '05'
                            ? 'Documents & ANR'
                            : 'Marketplace SaaS'}
                </a>
              ))}
            </div>
            <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {METRICS.map(({ icon: Icon, value, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 rounded-xl border border-white bg-white p-3.5 shadow-[0_1px_3px_rgba(18,59,99,0.04)] sm:p-4"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#dce9ff] text-[#234871]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-lg font-bold tabular-nums text-[#002546]">{value}</p>
                    <p className="text-[10px] leading-4 text-[#596b80]">{label}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10px] leading-4 text-[#7890aa]">
              *Indicateurs illustratifs issus du design de démonstration, à confirmer avant toute
              mise en production.
            </p>
          </div>
        </section>

        <div className="mx-auto flex max-w-[1440px] flex-col gap-14 px-4 py-12 md:gap-20 md:px-8 md:py-16">
          {MODULES.map((module, index) => (
            <ModuleSection key={module.id} module={module} index={index} />
          ))}
        </div>

        <section className="bg-[#eff4ff]/70 px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-[1440px]">
            <PageHeading
              eyebrow="Productivité & suivi"
              title="Une gestion centralisée pour vos démarches fiscales"
              description="Comparez le suivi manuel de démarches dispersées avec les avantages d’un espace numérique organisé."
            />
            <div className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_4px_16px_rgba(18,59,99,0.06)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left">
                  <thead>
                    <tr className="bg-[#f4f7fb]">
                      <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-[#596b80] sm:px-5">
                        Critères
                      </th>
                      <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-[#596b80] sm:px-5">
                        Démarches dispersées
                      </th>
                      <th className="bg-[#dce9ff]/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-[#234871] sm:px-5">
                        <span className="inline-flex items-center gap-2">
                          <BadgeCheck className="size-4" aria-hidden="true" />
                          Espace GUC
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8edf4]">
                    {COMPARISON.map(({ criterion, classic, guc }) => (
                      <tr key={criterion} className="transition-colors hover:bg-[#f8f9ff]">
                        <th
                          scope="row"
                          className="px-4 py-4 text-xs font-semibold text-[#002546] sm:px-5"
                        >
                          {criterion}
                        </th>
                        <td className="px-4 py-4 text-xs leading-5 text-[#596b80] sm:px-5">
                          <span className="flex items-start gap-2">
                            <XCircle
                              className="mt-0.5 size-4 shrink-0 text-[#ba6a62]"
                              aria-hidden="true"
                            />
                            {classic}
                          </span>
                        </td>
                        <td className="bg-[#eff4ff]/55 px-4 py-4 text-xs font-medium leading-5 text-[#234871] sm:px-5">
                          <span className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 size-4 shrink-0 text-[#26734b]"
                              aria-hidden="true"
                            />
                            {guc}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto grid max-w-[1440px] gap-4 lg:grid-cols-2">
            <article className="relative flex min-h-72 flex-col justify-between overflow-hidden rounded-xl bg-[#002546] p-6 text-white shadow-[0_8px_24px_rgba(18,59,99,0.14)] sm:p-8">
              <div className="pointer-events-none absolute -bottom-16 -right-12 size-64 rounded-full bg-[#123b63] blur-2xl" />
              <div className="relative">
                <span className="inline-flex items-center gap-2 rounded-md bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-[#eaf1ff]">
                  <Building2 className="size-3.5" aria-hidden="true" />
                  Entreprises, PME &amp; indépendants
                </span>
                <h2 className="mt-5 max-w-lg text-2xl font-bold leading-tight sm:text-3xl">
                  Activez votre compte d’entreprise et découvrez vos services
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-6 text-[#d2e4ff]">
                  Créez votre espace pour retrouver les services proposés aux contribuables et
                  commencer à organiser vos démarches.
                </p>
              </div>
              <div className="relative mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#004a7a]"
                >
                  Créer un compte contribuable
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <span className="text-[10px] text-[#d2e4ff]">Inscription en ligne</span>
              </div>
            </article>
            <article className="flex min-h-72 flex-col justify-between rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_4px_16px_rgba(18,59,99,0.06)] sm:p-8">
              <div>
                <span className="inline-flex items-center gap-2 rounded-md bg-[#dce9ff] px-2.5 py-1 text-[10px] font-semibold text-[#234871]">
                  <Workflow className="size-3.5" aria-hidden="true" />
                  Éditeurs de logiciels &amp; ESN
                </span>
                <h2 className="mt-5 max-w-lg text-2xl font-bold leading-tight text-[#002546] sm:text-3xl">
                  Vous développez des outils pour les entreprises ?
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-6 text-[#596b80]">
                  Parcourez les solutions présentées dans la marketplace et découvrez les outils
                  disponibles pour les organisations.
                </p>
              </div>
              <Link
                href="/marketplace"
                className="mt-6 inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-lg border border-[#dce4ef] bg-[#f8f9ff] px-4 py-2.5 text-sm font-semibold text-[#234871] transition-colors hover:bg-[#eff4ff]"
              >
                Découvrir la marketplace SaaS
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e2e8f0] bg-[#f1f5fb] px-4 py-8 md:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 font-semibold text-[#002546]"
              >
                <span className="flex size-8 items-center justify-center rounded-md bg-[#002546] text-white">
                  <Landmark className="size-4" aria-hidden="true" />
                </span>
                GUC Cameroun
              </Link>
              <p className="mt-3 max-w-xs text-xs leading-5 text-[#596b80]">
                Guichet Unique du Contribuable, au service d’une fiscalité plus accessible et
                connectée.
              </p>
            </div>
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-wide text-[#002546]">
                Navigation
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-[#596b80]">
                <li>
                  <Link href="/" className="hover:text-[#00629f]">
                    Accueil
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[#00629f]">
                    À propos
                  </Link>
                </li>
                <li>
                  <Link href="/features" className="hover:text-[#00629f]">
                    Fonctionnalités
                  </Link>
                </li>
                <li>
                  <Link href="/marketplace" className="hover:text-[#00629f]">
                    Marketplace
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-wide text-[#002546]">
                Espace usagers
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-[#596b80]">
                <li>
                  <Link href="/register" className="hover:text-[#00629f]">
                    Créer un compte
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-[#00629f]">
                    Se connecter
                  </Link>
                </li>
                <li>
                  <Link href="/marketplace" className="hover:text-[#00629f]">
                    Solutions disponibles
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-wide text-[#002546]">
                Assistance
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-[#596b80]">
                <li>
                  <Link href="/support" className="hover:text-[#00629f]">
                    Centre d’aide
                  </Link>
                </li>
                <li>
                  <a href="tel:8200" className="hover:text-[#00629f]">
                    Contacter un conseiller
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-7 flex flex-col justify-between gap-3 rounded-lg bg-white px-4 py-3 text-[11px] text-[#596b80] sm:flex-row sm:items-center">
            <span className="font-semibold text-[#002546]">République du Cameroun · CEMAC</span>
            <span>
              © {new Date().getFullYear()} Ministère des Finances — Direction Générale des Impôts.
            </span>
            <a href="tel:+237222201800" className="font-semibold text-[#002546]">
              Ligne verte : +237 222 20 18 00 / 8200
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
