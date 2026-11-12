'use client';

import { usePathname } from 'next/navigation';

import { Spinner } from '@/components/common/loading';
import { routing, type Locale } from '@/i18n/routing';
import { cn } from '@workspace/ui/lib/utils';

const LOADING_COPY: Record<Locale, { label: string; subtitle: string }> = {
  fr: {
    label: 'Préparation de votre espace…',
    subtitle: 'Nous rassemblons les informations nécessaires. Encore un instant.',
  },
  en: {
    label: 'Getting your workspace ready…',
    subtitle: 'We’re preparing the information you need. This will only take a moment.',
  },
  es: {
    label: 'Preparando tu espacio…',
    subtitle: 'Estamos reuniendo la información necesaria. Será solo un momento.',
  },
  pt: {
    label: 'Preparando seu espaço…',
    subtitle: 'Estamos reunindo as informações necessárias. Só mais um instante.',
  },
  ar: {
    label: 'جارٍ تجهيز مساحتك…',
    subtitle: 'نجهّز المعلومات اللازمة. لن يستغرق الأمر سوى لحظات.',
  },
  sg: {
    label: 'Getting your workspace ready…',
    subtitle: 'We’re preparing the information you need. This will only take a moment.',
  },
};

function getPathLocale(pathname: string): Locale {
  const firstSegment = pathname.split('/').filter(Boolean)[0];
  return routing.locales.find((locale) => locale === firstSegment) ?? 'fr';
}

export function RouteLoadingState({
  variant = 'centered',
  className,
}: {
  variant?: 'centered' | 'inline';
  className?: string;
}) {
  const locale = getPathLocale(usePathname());
  const copy = LOADING_COPY[locale];

  if (variant === 'inline') {
    return (
      <div className={cn('space-y-2', className)} aria-live="polite">
        <p className="text-foreground text-sm font-medium">{copy.label}</p>
        <p className="text-muted-foreground text-xs">{copy.subtitle}</p>
      </div>
    );
  }

  return (
    <section
      aria-busy="true"
      className={cn(
        'flex min-h-[50svh] flex-col items-center justify-center gap-5 px-4 py-12 text-center',
        className,
      )}
    >
      <Spinner
        size="xl"
        className="text-primary dark:text-sidebar-primary"
        ariaLabel={copy.label}
      />
      <div className="flex flex-col gap-1.5">
        <p className="text-foreground text-sm font-medium">{copy.label}</p>
        <p className="text-muted-foreground max-w-sm text-xs">{copy.subtitle}</p>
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
