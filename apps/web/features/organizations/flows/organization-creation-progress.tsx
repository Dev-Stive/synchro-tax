'use client';

import { motion } from 'framer-motion';
import { Check, Circle, LoaderCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

export type OrganizationCreationStage =
  'preparing' | 'creating' | 'marketplace' | 'session' | 'complete';

const PROGRESS_STEPS = [
  {
    id: 'request',
    titleKey: 'progress.steps.request.title',
    descriptionKey: 'progress.steps.request.description',
  },
  {
    id: 'server',
    titleKey: 'progress.steps.server.title',
    descriptionKey: 'progress.steps.server.description',
  },
  {
    id: 'session',
    titleKey: 'progress.steps.session.title',
    descriptionKey: 'progress.steps.session.description',
  },
  {
    id: 'marketplace',
    titleKey: 'progress.steps.marketplace.title',
    descriptionKey: 'progress.steps.marketplace.description',
  },
  {
    id: 'ready',
    titleKey: 'progress.steps.ready.title',
    descriptionKey: 'progress.steps.ready.description',
  },
] as const;

const STAGE_INDEX: Record<OrganizationCreationStage, number> = {
  preparing: 0,
  creating: 1,
  session: 2,
  marketplace: 3,
  complete: 4,
};

interface OrganizationCreationProgressProps {
  stage: OrganizationCreationStage;
  isExiting: boolean;
  marketplaceEnabled: boolean;
}

export function OrganizationCreationProgress({
  stage,
  isExiting,
  marketplaceEnabled,
}: OrganizationCreationProgressProps) {
  const t = useTranslations('organizations.onboarding');
  const steps = marketplaceEnabled
    ? PROGRESS_STEPS
    : PROGRESS_STEPS.filter((step) => step.id !== 'marketplace');
  const activeIndex = stage === 'complete' ? steps.length - 1 : STAGE_INDEX[stage];
  const isComplete = stage === 'complete';

  return (
    <motion.section
      aria-busy={!isComplete}
      aria-live="polite"
      aria-label={t('progress.title')}
      initial={{ opacity: 0, y: 10 }}
      animate={
        isExiting
          ? { opacity: 0, y: -8, height: 0, marginTop: 0 }
          : { opacity: 1, y: 0, height: 'auto' }
      }
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="w-full max-w-xl overflow-hidden p-5"
    >
      <div className="mb-7 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-primary text-xs font-bold uppercase tracking-[0.14em]">
            {t('progress.eyebrow')}
          </p>
          <h2 className="text-xl font-semibold tracking-tight">{t('progress.title')}</h2>
        </div>
      </div>

      <ol className="space-y-0">
        {steps.map((step, index) => {
          const isDone = index < activeIndex || isComplete;
          const isCurrent = index === activeIndex && !isComplete;

          return (
            <li key={step.id} className="relative flex gap-4 pb-6 last:pb-0">
              {index < steps.length - 1 && (
                <span
                  aria-hidden
                  className={`left-3.75 absolute top-8 h-[calc(100%-1rem)] w-0.5 transition-colors duration-300 ${
                    isDone ? 'bg-primary' : 'bg-border'
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                  isDone
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isCurrent
                      ? 'border-primary bg-background text-primary ring-primary/10 ring-4'
                      : 'border-border bg-muted text-muted-foreground'
                }`}
              >
                {isDone ? (
                  <Check className="size-4" aria-hidden />
                ) : isCurrent ? (
                  <LoaderCircle
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden
                  />
                ) : (
                  <Circle className="size-2.5 fill-current" aria-hidden />
                )}
              </span>
              <div className="min-w-0 pt-0.5">
                <p
                  className={`text-sm font-semibold ${isCurrent ? 'text-foreground' : isDone ? 'text-foreground/80' : 'text-muted-foreground'}`}
                >
                  {t(step.titleKey)}
                </p>
                <p className="text-muted-foreground mt-1 text-sm leading-5">
                  {t(step.descriptionKey)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </motion.section>
  );
}
