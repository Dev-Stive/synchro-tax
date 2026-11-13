'use client';

import { usePathname } from 'next/navigation';

import { Spinner } from '@/components/common/loading';
import { routing, type Locale } from '@/i18n/routing';
import { cn } from '@workspace/ui/lib/utils';

type LoadingScope = 'workspace' | 'organization' | 'personal';
type LoadingCopy = Record<LoadingScope, { label: string; subtitle: string }>;

const LOADING_COPY: Record<Locale, LoadingCopy> = {
  fr: {
    workspace: {
      label: 'Préparation de votre espace…',
      subtitle: 'Nous rassemblons les informations nécessaires. Encore un instant.',
    },
    organization: {
      label: 'Chargement de votre organisation…',
      subtitle: 'Nous préparons les informations de cet espace.',
    },
    personal: {
      label: 'Chargement de votre espace personnel…',
      subtitle: 'Nous préparons les informations de votre compte.',
    },
  },
  en: {
    workspace: {
      label: 'Getting your workspace ready…',
      subtitle: 'We’re preparing the information you need. This will only take a moment.',
    },
    organization: {
      label: 'Loading your organization…',
      subtitle: 'We’re preparing this organization’s workspace.',
    },
    personal: {
      label: 'Loading your personal space…',
      subtitle: 'We’re preparing your account information.',
    },
  },
  es: {
    workspace: {
      label: 'Preparando tu espacio…',
      subtitle: 'Estamos reuniendo la información necesaria. Será solo un momento.',
    },
    organization: {
      label: 'Cargando tu organización…',
      subtitle: 'Estamos preparando el espacio de esta organización.',
    },
    personal: {
      label: 'Cargando tu espacio personal…',
      subtitle: 'Estamos preparando la información de tu cuenta.',
    },
  },
  pt: {
    workspace: {
      label: 'Preparando seu espaço…',
      subtitle: 'Estamos reunindo as informações necessárias. Só mais um instante.',
    },
    organization: {
      label: 'Carregando sua organização…',
      subtitle: 'Estamos preparando o espaço desta organização.',
    },
    personal: {
      label: 'Carregando seu espaço pessoal…',
      subtitle: 'Estamos preparando as informações da sua conta.',
    },
  },
  ar: {
    workspace: {
      label: 'جارٍ تجهيز مساحتك…',
      subtitle: 'نجهّز المعلومات اللازمة. لن يستغرق الأمر سوى لحظات.',
    },
    organization: {
      label: 'جارٍ تحميل مؤسستك…',
      subtitle: 'نجهّز مساحة العمل الخاصة بهذه المؤسسة.',
    },
    personal: {
      label: 'جارٍ تحميل مساحتك الشخصية…',
      subtitle: 'نجهّز معلومات حسابك.',
    },
  },
  sg: {
    workspace: {
      label: 'Getting your workspace ready…',
      subtitle: 'We’re preparing the information you need. This will only take a moment.',
    },
    organization: {
      label: 'Loading your organization…',
      subtitle: 'We’re preparing this organization’s workspace.',
    },
    personal: {
      label: 'Loading your personal space…',
      subtitle: 'We’re preparing your account information.',
    },
  },
};

function getPathContext(pathname: string): { locale: Locale; scope: LoadingScope } {
  const segments = pathname.split('/').filter(Boolean);
  const locale = routing.locales.find((candidate) => candidate === segments[0]) ?? 'fr';
  const routeSegments = locale === segments[0] ? segments.slice(1) : segments;
  const scope: LoadingScope =
    routeSegments[0] === 'o'
      ? 'organization'
      : routeSegments[0] === 'me'
        ? 'personal'
        : 'workspace';

  return { locale, scope };
}

export function RouteLoadingState({
  variant = 'centered',
  className,
  label,
  description,
}: {
  variant?: 'centered' | 'inline' | 'full-page';
  className?: string;
  label?: string;
  description?: string;
}) {
  const { locale, scope } = getPathContext(usePathname());
  const copy = LOADING_COPY[locale][scope];
  const loadingLabel = label ?? copy.label;
  const loadingDescription = description ?? copy.subtitle;

  if (variant === 'inline') {
    return (
      <div className={cn('space-y-2', className)} aria-busy="true" aria-live="polite">
        <p className="text-foreground text-sm font-medium">{loadingLabel}</p>
        <p className="text-muted-foreground text-xs">{loadingDescription}</p>
      </div>
    );
  }

  return (
    <section
      aria-busy="true"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-5 px-4 py-12 text-center',
        variant === 'full-page' ? 'min-h-svh' : 'min-h-[50svh]',
        className,
      )}
    >
      <Spinner
        size="xl"
        className="text-primary dark:text-sidebar-primary"
        ariaLabel={loadingLabel}
      />
      <div className="flex flex-col gap-1.5">
        <p className="text-foreground text-sm font-medium">{loadingLabel}</p>
        <p className="text-muted-foreground max-w-sm text-xs">{loadingDescription}</p>
      </div>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="bg-muted-foreground/60 size-1.5 rounded-full motion-safe:animate-pulse"
            style={{ animationDelay: `${dot * 200}ms` }}
          />
        ))}
      </div>
    </section>
  );
}

RouteLoadingState.displayName = 'RouteLoadingState';
