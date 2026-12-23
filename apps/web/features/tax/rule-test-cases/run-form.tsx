'use client';

/**
 * Formulaire dédié à l'exécution ponctuelle d'un scénario fiscal enregistré.
 *
 * Il présente les entrées et le résultat attendu persistés, appelle le
 * workflow API en lecture seule, puis affiche la comparaison exacte et les
 * étapes explicatives du moteur. Une réussite individuelle ne publie jamais
 * le jeu : la validation complète reste un workflow séparé.
 *
 * @module features/tax/rule-test-cases/run-form
 */
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import {
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  CancelCircleIcon,
  File02Icon,
  TestTubeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { ErrorState } from '@/components/common/error-state';
import { MoneyAmount } from '@/components/common/money-amount';
import { TaxAuthorityLogo } from '@/components/common/tax-authority-logo';
import { Spinner } from '@/components/common/loading';
import { LoadingState } from '@/components/layout/loading-state';
import { ReferenceLink } from '@/components/tables/factory';
import { toJsonPreviewValue } from '@/components/common/json-value-preview';
import { useEnabledCountries } from '@/features/reference/hooks';
import {
  useRunTaxRuleTestCase,
  useRunTaxRuleTestCases,
  useTaxObligationType,
  useTaxRule,
  useTaxRuleSet,
  useTaxRuleTestCase,
} from '@/features/tax/hooks';
import { resourceOverlayPath } from '@/lib/constants/routes';

import { TaxJsonValuePreview } from '../tax-json-value-preview';
import { TaxExplanationPreview } from '../tax-explanation-preview';
import { getExpectedTaxAmount, getSupportedTaxCurrency } from './presentation';

/** Callbacks minimaux requis par le formulaire de test spécialisé. */
export interface TaxRuleTestCaseRunFormProps {
  /** UUID du scénario enregistré à exécuter. */
  id?: string;
  /** Ferme l'overlay sans modifier le scénario. */
  onCancel: () => void;
}

/**
 * Résout le scénario, ses références d'affichage et les données de test.
 *
 * @param props Identifiant du scénario et callback de fermeture.
 * @returns État de chargement/erreur ou formulaire d'exécution complet.
 */
export function TaxRuleTestCaseRunForm({
  id,
  onCancel,
}: TaxRuleTestCaseRunFormProps): ReactElement {
  const t = useTranslations('admin.tax.ruleTestCases');
  const testCase = useTaxRuleTestCase(id ?? '', { enabled: Boolean(id) });
  const record = testCase.data;
  const rule = useTaxRule(record?.ruleId ?? '', { enabled: Boolean(record?.ruleId) });
  const obligationTypeQuery = useTaxObligationType(rule.data?.obligationTypeId ?? '', {
    enabled: Boolean(rule.data?.obligationTypeId),
  });
  const ruleSet = useTaxRuleSet(record?.ruleSetId ?? '', {
    enabled: Boolean(record?.ruleSetId),
  });
  const countries = useEnabledCountries();
  const run = useRunTaxRuleTestCase();
  const runAll = useRunTaxRuleTestCases();
  const locale = useLocale();
  const runOutputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      !run.isPending &&
      !run.data &&
      !run.error &&
      !runAll.isPending &&
      !runAll.data &&
      !runAll.error
    ) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      runOutputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [run.data, run.error, run.isPending, runAll.data, runAll.error, runAll.isPending]);

  if (!id) {
    return <ErrorState error={t('detail.notFound')} retryable={false} />;
  }
  if (testCase.isPending) {
    return (
      <LoadingState
        variant="centered"
        label={t('form.loading')}
        className="min-h-[calc(100dvh-8rem)]"
      />
    );
  }
  if (testCase.isError || !record) {
    return (
      <ErrorState
        error={testCase.error ?? t('detail.notFound')}
        onRetry={() => void testCase.refetch()}
        isPending={testCase.isFetching}
        retryLabel={t('actions.retry')}
      />
    );
  }

  const ruleRecord = rule.data;
  const obligationType = obligationTypeQuery.data;
  const ruleSetRecord = ruleSet.data;
  const country = countries.data?.find(
    (candidate) => candidate.code === ruleSetRecord?.countryCode,
  );
  const currency =
    getSupportedTaxCurrency(
      typeof ruleRecord?.formula.currency === 'string' ? ruleRecord.formula.currency : undefined,
    ) ?? getSupportedTaxCurrency(country?.defaultCurrency);
  const expectedAmount = getExpectedTaxAmount(record.expected);
  const result = run.data;
  const resultPanelClass = result?.passed
    ? 'border-success/40 border-s-4 bg-success/5'
    : 'border-destructive/40 border-s-4 bg-destructive/5';
  const resultStatusClass = result?.passed
    ? 'border-success/30 bg-success/10 text-success'
    : 'border-destructive/30 bg-destructive/10 text-destructive';
  const actualValueClass = result?.passed
    ? 'border-success/30 bg-success/10'
    : 'border-destructive/30 bg-destructive/10';

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-6">
      <header className="border-border/70 bg-card/30 flex min-w-0 items-start gap-3 rounded-sm border p-4">
        <TaxAuthorityLogo
          src={obligationType?.logoUrl}
          fallbackSrcs={[obligationType?.authority?.logoUrl]}
          alt={obligationType?.label ?? ruleRecord?.obligationLabel ?? record.name}
          className="h-10 max-w-36"
          layout="intrinsic"
          fallback={<HugeiconsIcon icon={File02Icon} className="size-5" aria-hidden />}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
            {t('form.run.title')}
          </p>
          <h2 className="wrap-break-word text-lg font-semibold">{record.name}</h2>
          <p className="text-muted-foreground text-sm">{t('form.run.description')}</p>
        </div>
      </header>

      {(rule.isError || obligationTypeQuery.isError || ruleSet.isError || countries.isError) && (
        <ErrorState
          error={
            rule.error ??
            obligationTypeQuery.error ??
            ruleSet.error ??
            countries.error ??
            t('form.run.referenceError')
          }
          retryable={false}
          variant="compact"
          className="max-w-none"
        />
      )}

      <div className="space-y-3">
        {ruleRecord ? (
          <TaxJsonValuePreview
            label={t('form.run.ruleFormula')}
            value={toJsonPreviewValue(ruleRecord.formula)}
            valueTone="formula"
            currencyCode={currency}
            countries={countries.data ?? []}
            showCopyButton={false}
          />
        ) : rule.isPending ? (
          <p className="text-muted-foreground text-sm">{t('form.loadingRule')}</p>
        ) : null}
      </div>

      <div className="space-y-3">
        <TaxJsonValuePreview
          label={t('form.run.inputs')}
          value={toJsonPreviewValue(record.inputs)}
          valueTone="input"
          currencyCode={currency}
          countries={countries.data ?? []}
          showCopyButton={false}
        />
      </div>

      <section className="space-y-3">
        <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
          {t('form.run.expected')}
        </h3>
        <div className="space-y-3">
          {expectedAmount !== null && (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-muted-foreground text-sm">{t('form.run.expectedAmount')}</span>
              {currency ? (
                <MoneyAmount
                  amount={expectedAmount}
                  currency={currency}
                  locale={locale}
                  size="lg"
                />
              ) : (
                <data
                  value={expectedAmount}
                  className="font-mono text-lg font-semibold tabular-nums"
                >
                  {expectedAmount}
                </data>
              )}
            </div>
          )}
          <TaxJsonValuePreview
            label={t('table.expected')}
            value={toJsonPreviewValue(record.expected)}
            valueTone="expected"
            currencyCode={currency}
            countries={countries.data ?? []}
            showCopyButton={false}
          />
        </div>
      </section>

      <div ref={runOutputRef} className="scroll-mb-28 scroll-mt-4 space-y-4">
        {run.isPending || runAll.isPending ? (
          <LoadingState
            variant="centered"
            label={run.isPending ? t('form.run.running') : t('form.run.runningAll')}
            className="min-h-[calc(100dvh-8rem)] py-8"
          />
        ) : (
          <>
            {run.isError && (
              <ErrorState
                error={run.error}
                retryable={false}
                variant="inline"
                className="max-w-none"
              />
            )}

            {result && (
              <section
                className={`space-y-4 rounded-md border p-4 ${resultPanelClass}`}
                aria-live="polite"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <HugeiconsIcon
                      icon={result.passed ? CheckmarkCircle02Icon : CancelCircleIcon}
                      className={`size-5 ${result.passed ? 'text-success' : 'text-destructive'}`}
                      aria-hidden
                    />
                    {t('form.run.result')}
                  </h3>
                  <Badge variant="outline" className={`gap-1.5 ${resultStatusClass}`}>
                    {t(result.passed ? 'form.run.passed' : 'form.run.failed')}
                  </Badge>
                </div>

                {result.isErrorTest ? (
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div className="border-border/70 bg-background/70 space-y-1 rounded-sm border p-3">
                      <dt className="text-muted-foreground text-sm">
                        {t('form.run.expectedError')}
                      </dt>
                      <dd className="font-mono font-semibold">
                        {result.expectedError ?? t('values.amountUnavailable')}
                      </dd>
                    </div>
                    <div className={`space-y-1 rounded-sm border p-3 ${actualValueClass}`}>
                      <dt className="text-muted-foreground text-sm">{t('form.run.actualError')}</dt>
                      <dd className="font-mono font-semibold">
                        {result.actualError ?? t('values.amountUnavailable')}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {result.expectedAmount != null && (
                      <div className="border-border/70 bg-background/70 space-y-1 rounded-sm border p-3">
                        <dt className="text-muted-foreground text-sm">
                          {t('form.run.expectedAmount')}
                        </dt>
                        <dd>
                          {currency ? (
                            <MoneyAmount
                              amount={result.expectedAmount}
                              currency={currency}
                              locale={locale}
                              size="md"
                            />
                          ) : (
                            <data
                              value={result.expectedAmount}
                              className="font-mono font-semibold tabular-nums"
                            >
                              {result.expectedAmount}
                            </data>
                          )}
                        </dd>
                      </div>
                    )}
                    {result.actualAmount != null && (
                      <div className={`space-y-1 rounded-sm border p-3 ${actualValueClass}`}>
                        <dt className="text-muted-foreground text-sm">
                          {t('form.run.actualAmount')}
                        </dt>
                        <dd>
                          {currency ? (
                            <MoneyAmount
                              amount={result.actualAmount}
                              currency={currency}
                              locale={locale}
                              size="md"
                            />
                          ) : (
                            <data
                              value={result.actualAmount}
                              className="font-mono font-semibold tabular-nums"
                            >
                              {result.actualAmount}
                            </data>
                          )}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}

                <p className="border-border/70 text-muted-foreground border-t pt-3 text-sm">
                  {t('form.run.ruleVersion', { version: result.ruleVersion })}
                </p>

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold">{t('form.run.actualOutputs')}</h4>
                  <TaxJsonValuePreview
                    label={t('form.run.actualOutputs')}
                    value={toJsonPreviewValue(result.actualOutputs)}
                    valueTone="actual"
                    currencyCode={currency}
                    countries={countries.data ?? []}
                    showCopyButton={false}
                  />
                </div>

                <div className="space-y-2">
                  {result.explanation.length > 0 ? (
                    <TaxExplanationPreview
                      label={t('form.run.explanation')}
                      steps={result.explanation}
                      currencyCode={currency}
                    />
                  ) : (
                    <p className="text-muted-foreground text-sm">{t('form.run.noExplanation')}</p>
                  )}
                </div>

                <div className="border-border/70 space-y-2 border-t pt-4">
                  <p className="text-muted-foreground text-sm">{t('form.run.fullValidation')}</p>
                  <ReferenceLink
                    href={resourceOverlayPath('tax.rule-sets', {
                      mode: 'view',
                      id: record.ruleSetId,
                    })}
                    className="text-primary inline-flex items-center gap-2 text-sm font-medium"
                  >
                    {t('form.run.openRuleSet')}
                    <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" aria-hidden />
                  </ReferenceLink>
                </div>
              </section>
            )}

            {runAll.isError && (
              <ErrorState
                error={runAll.error}
                retryable={false}
                variant="inline"
                className="max-w-none"
              />
            )}

            {runAll.data && (
              <section className="border-border space-y-3 rounded-md border p-4" aria-live="polite">
                <h3 className="font-semibold">{t('form.run.allResult')}</h3>
                <p className="text-muted-foreground text-sm">
                  {t('form.run.allSummary', {
                    passed: runAll.data.passed,
                    total: runAll.data.total,
                  })}
                </p>
                <ul className="divide-border divide-y">
                  {runAll.data.results.map((item) => (
                    <li
                      key={item.testCaseId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                    >
                      <span>{item.name}</span>
                      <Badge variant={item.passed ? 'default' : 'destructive'}>
                        {t(item.passed ? 'form.run.passed' : 'form.run.failed')}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      <footer className="border-border/70 bg-background/95 sticky bottom-0 z-10 -mx-5 mt-auto flex flex-col-reverse gap-2 border-t px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 backdrop-blur-md sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={run.isPending || runAll.isPending}
          className="h-10 w-full gap-2 sm:w-auto"
        >
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
          {t('actions.cancel')}
        </Button>
        <Button
          type="button"
          onClick={() => {
            run.reset();
            run.mutate({ id: record.id, idempotencyKey: crypto.randomUUID() });
          }}
          disabled={run.isPending || runAll.isPending}
          className="h-10 w-full gap-2 sm:w-auto"
        >
          {run.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <HugeiconsIcon icon={TestTubeIcon} className="size-4" aria-hidden />
          )}
          {run.isPending ? t('form.run.running') : t('actions.test')}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            runAll.reset();
            runAll.mutate(record.ruleId);
          }}
          disabled={run.isPending || runAll.isPending}
          className="h-10 w-full gap-2 sm:w-auto"
        >
          {runAll.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <HugeiconsIcon icon={TestTubeIcon} className="size-4" aria-hidden />
          )}
          {runAll.isPending ? t('form.run.runningAll') : t('form.run.runAll')}
        </Button>
      </footer>
    </div>
  );
}

TaxRuleTestCaseRunForm.displayName = 'TaxRuleTestCaseRunForm';
