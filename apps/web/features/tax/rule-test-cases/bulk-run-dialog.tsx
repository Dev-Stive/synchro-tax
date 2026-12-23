'use client';

/**
 * Panneau responsive de revue et d'exécution séquentielle des scénarios.
 *
 * Les scénarios sont chargés par curseur avant le lancement. Chaque exécution
 * est ensuite envoyée individuellement au backend afin d'afficher une
 * progression réelle et de conserver le détail de chaque résultat.
 *
 * @module features/tax/rule-test-cases/bulk-run-dialog
 */
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  File02Icon,
  TestTubeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type {
  PlatformRuleTestCasesControllerRunTestResponse,
  RuleTestCaseResponse,
} from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@workspace/ui/components/drawer';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { Spinner } from '@/components/common/loading';
import { toJsonPreviewValue } from '@/components/common/json-value-preview';
import { useIsMobile } from '@/hooks/use-media-query';
import { getErrorMessage, toApiError } from '@/lib/api/errors';

import { taxApi } from '../api';
import { useRunTaxRuleTestCase, useTaxRule } from '../hooks';
import { TaxJsonValuePreview } from '../tax-json-value-preview';
import { TaxExplanationPreview } from '../tax-explanation-preview';

/** Résultat d'un scénario pendant ou après l'exécution groupée. */
type TestCaseRunOutcome =
  | { status: 'pending' | 'running' }
  | {
      status: 'passed' | 'failed';
      result: PlatformRuleTestCasesControllerRunTestResponse;
    }
  | { status: 'error'; error: string };

/** Props contrôlant la règle et la fermeture du panneau de tests. */
export interface TaxRuleBulkTestOverlayProps {
  /** UUID de la règle dont tous les scénarios doivent être testés. */
  ruleId: string;
  /** Libellé de la règle affiché dans le titre du dialogue. */
  ruleLabel: string;
  /** Ferme le panneau après annulation ou lorsque le récapitulatif est prêt. */
  onClose: () => void;
}

/**
 * Charge tous les scénarios de la règle et les exécute un par un.
 *
 * @param props Identifiant et libellé de la règle, callback de fermeture.
 * @returns Drawer mobile ou dialogue desktop avec progression et résultats.
 */
export function TaxRuleBulkTestOverlay({
  ruleId,
  ruleLabel,
  onClose,
}: TaxRuleBulkTestOverlayProps): ReactElement {
  const t = useTranslations('admin.tax.rules');
  const isMobile = useIsMobile();
  const [outcomes, setOutcomes] = useState<Record<string, TestCaseRunOutcome>>({});
  const [runningCaseId, setRunningCaseId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const runTestCase = useRunTaxRuleTestCase();
  const ruleQuery = useTaxRule(ruleId);
  const casesQuery = useQuery({
    queryKey: ['tax', 'rule-test-cases', 'bulk-run', ruleId],
    queryFn: () => loadAllRuleTestCases(ruleId, t('bulkRun.paginationError')),
    staleTime: 0,
  });

  const testCases = casesQuery.data ?? [];
  const completedCount = testCases.reduce(
    (count, testCase) =>
      count +
      (outcomes[testCase.id]?.status !== undefined &&
      outcomes[testCase.id]?.status !== 'pending' &&
      outcomes[testCase.id]?.status !== 'running'
        ? 1
        : 0),
    0,
  );
  const passedCount = testCases.reduce(
    (count, testCase) => count + (outcomes[testCase.id]?.status === 'passed' ? 1 : 0),
    0,
  );
  const failedCount = completedCount - passedCount;
  const progressValue = testCases.length
    ? Math.round((completedCount / testCases.length) * 100)
    : 0;

  const handleStart = async () => {
    if (isRunning || !testCases.length) return;

    setOutcomes({});
    setRunningCaseId(null);
    setIsComplete(false);
    setIsRunning(true);

    for (const testCase of testCases) {
      setRunningCaseId(testCase.id);
      setOutcomes((current) => ({ ...current, [testCase.id]: { status: 'running' } }));

      try {
        const result = await runTestCase.mutateAsync({
          id: testCase.id,
          idempotencyKey: crypto.randomUUID(),
        });
        setOutcomes((current) => ({
          ...current,
          [testCase.id]: { status: result.passed ? 'passed' : 'failed', result },
        }));
      } catch (error) {
        setOutcomes((current) => ({
          ...current,
          [testCase.id]: {
            status: 'error',
            error: getErrorMessage(toApiError(error), t('bulkRun.executionErrorFallback')),
          },
        }));
      }

      setRunningCaseId(null);
    }

    setIsRunning(false);
    setIsComplete(true);
  };

  const title = t('bulkRun.title', { rule: ruleLabel });
  const summary = isComplete ? (
    <p className="text-sm font-medium" role="status" aria-live="polite">
      {t('bulkRun.summary', {
        passed: passedCount,
        failed: failedCount,
        total: testCases.length,
      })}
    </p>
  ) : null;
  const progressPanel =
    testCases.length > 0 ? (
      <div className="border-border bg-muted/20 mt-3 space-y-2 rounded-sm border p-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground" aria-live="polite">
            {t('bulkRun.progress', {
              completed: completedCount,
              total: testCases.length,
            })}
          </span>
          <span className="font-mono tabular-nums">{progressValue}%</span>
        </div>
        <div
          className="bg-muted h-2 overflow-hidden rounded-sm"
          role="progressbar"
          aria-label={t('bulkRun.progressLabel')}
          aria-valuemin={0}
          aria-valuemax={testCases.length}
          aria-valuenow={completedCount}
        >
          <div className="flex h-full gap-px">
            {testCases.map((testCase) => {
              const status = outcomes[testCase.id]?.status;
              const segmentColor =
                status === 'passed'
                  ? 'bg-success'
                  : status === 'failed' || status === 'error'
                    ? 'bg-destructive'
                    : status === 'running'
                      ? 'bg-primary motion-safe:animate-pulse'
                      : 'bg-transparent';
              return (
                <span
                  key={testCase.id}
                  aria-hidden="true"
                  className={`h-full min-w-0 flex-1 transition-colors duration-300 ${segmentColor}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    ) : null;
  const header = isMobile ? (
    <DrawerHeader className="border-border bg-background sticky top-0 z-10 shrink-0 border-b px-5 py-4">
      <DrawerTitle className="flex items-center gap-2 text-base">
        <HugeiconsIcon icon={TestTubeIcon} className="size-5 shrink-0" aria-hidden />
        {title}
      </DrawerTitle>
      <DrawerDescription>{t('bulkRun.description')}</DrawerDescription>
      {summary}
      {progressPanel}
    </DrawerHeader>
  ) : (
    <DialogHeader className="border-border bg-background sticky top-0 z-10 shrink-0 border-b px-5 py-4">
      <DialogTitle className="flex items-center gap-2 text-base">
        <HugeiconsIcon icon={TestTubeIcon} className="size-5 shrink-0" aria-hidden />
        {title}
      </DialogTitle>
      <DialogDescription>{t('bulkRun.description')}</DialogDescription>
      {summary}
      {progressPanel}
    </DialogHeader>
  );
  const body = (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <details className="border-border bg-card/40 mx-5 mt-5 rounded-sm border p-3">
        <summary className="cursor-pointer text-sm font-semibold">
          {t('bulkRun.ruleFormula')}
        </summary>
        <div className="mt-3">
          {ruleQuery.isPending ? (
            <div className="text-muted-foreground flex items-center gap-2 text-sm" aria-busy="true">
              <Spinner className="size-4" />
              {t('bulkRun.formulaLoading')}
            </div>
          ) : ruleQuery.isError ? (
            <ErrorState
              error={ruleQuery.error}
              retryable={false}
              variant="inline"
              className="max-w-none"
            />
          ) : ruleQuery.data ? (
            <TaxJsonValuePreview
              label={t('bulkRun.ruleFormula')}
              value={toJsonPreviewValue(ruleQuery.data.formula)}
              showCopyButton={false}
            />
          ) : null}
        </div>
      </details>

      {casesQuery.isPending ? (
        <div
          className="text-muted-foreground flex min-h-[65dvh] flex-col items-center justify-center gap-4 p-6 text-center"
          aria-busy="true"
        >
          <Spinner size="xl" ariaLabel={t('bulkRun.loading')} />
          <p className="text-sm">{t('bulkRun.loading')}</p>
        </div>
      ) : casesQuery.isError ? (
        <div className="p-5">
          <ErrorState
            error={casesQuery.error}
            title={t('bulkRun.loadError')}
            onRetry={() => void casesQuery.refetch()}
            isPending={casesQuery.isFetching}
            retryLabel={t('actions.retry')}
            variant="inline"
            className="max-w-none"
          />
        </div>
      ) : testCases.length === 0 ? (
        <div className="flex min-h-[65dvh] items-center justify-center px-5">
          <EmptyState
            icon={File02Icon}
            title={t('bulkRun.noScenarios')}
            className="mx-0 w-full max-w-none justify-center py-8"
          />
        </div>
      ) : (
        <div className="space-y-3 p-5">
          <ol>
            {testCases.map((testCase, index) => (
              <BulkTestCaseRow
                key={testCase.id}
                testCase={testCase}
                outcome={outcomes[testCase.id] ?? { status: 'pending' }}
                isCurrent={runningCaseId === testCase.id}
                isLast={index === testCases.length - 1}
              />
            ))}
          </ol>
        </div>
      )}
    </div>
  );
  const footerActions = (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={onClose}
        disabled={isRunning}
        className="h-10 gap-2 rounded-sm"
      >
        <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
        {isComplete || casesQuery.isError ? t('actions.close') : t('bulkRun.cancel')}
      </Button>
      {!isComplete && (
        <Button
          type="button"
          onClick={() => void handleStart()}
          disabled={casesQuery.isPending || casesQuery.isError || !testCases.length || isRunning}
          className="h-10 gap-2 rounded-sm"
        >
          {isRunning ? (
            <Spinner className="size-4" />
          ) : (
            <HugeiconsIcon icon={TestTubeIcon} className="size-4" aria-hidden />
          )}
          {isRunning ? t('bulkRun.running') : t('bulkRun.start', { count: testCases.length || 0 })}
        </Button>
      )}
    </>
  );
  const footer = isMobile ? (
    <DrawerFooter className="border-border shrink-0 flex-row justify-end border-t p-4">
      {footerActions}
    </DrawerFooter>
  ) : (
    <DialogFooter className="border-border shrink-0 flex-row justify-end border-t p-4">
      {footerActions}
    </DialogFooter>
  );
  const handleOpenChange = (open: boolean) => {
    if (!open && !isRunning) onClose();
  };

  return isMobile ? (
    <Drawer open showSwipeHandle onOpenChange={handleOpenChange}>
      <DrawerContent className="m-0! h-[min(90dvh,56rem)]! max-h-[90dvh]! w-full! max-w-none! flex flex-col overflow-hidden rounded-t-xl border-x-0 border-b-0 border-t [--drawer-inset:0px]">
        {header}
        {body}
        {footer}
      </DrawerContent>
    </Drawer>
  ) : (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[min(85dvh,56rem)] max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-sm p-0 sm:max-w-4xl"
      >
        {header}
        {body}
        {footer}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Parcourt le catalogue complet de la règle avec les curseurs serveur.
 *
 * @param ruleId Règle à filtrer.
 * @param paginationError Message localisé en cas de curseur répété.
 * @returns Scénarios de toutes les pages, dans l'ordre retourné par l'API.
 * @throws Erreur si l'API répète un curseur au lieu de terminer la pagination.
 */
async function loadAllRuleTestCases(
  ruleId: string,
  paginationError: string,
): Promise<RuleTestCaseResponse[]> {
  const records: RuleTestCaseResponse[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;

  while (true) {
    const page = await taxApi.ruleTestCases.list({
      ruleId,
      limit: 200,
      ...(cursor ? { cursor } : {}),
    });
    records.push(...page.items);

    const nextCursor = page.nextCursor ?? undefined;
    if (!nextCursor) return records;
    if (seenCursors.has(nextCursor)) throw new Error(paginationError);

    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }
}

/**
 * Affiche le statut d'un scénario, son aperçu avant lancement et son résultat
 * détaillé après exécution.
 *
 * @param props Scénario sauvegardé, état de progression et statut courant.
 * @returns Ligne accessible de la progression groupée.
 */
function BulkTestCaseRow({
  testCase,
  outcome,
  isCurrent,
  isLast,
}: {
  testCase: RuleTestCaseResponse;
  outcome: TestCaseRunOutcome;
  isCurrent: boolean;
  isLast: boolean;
}): ReactElement {
  const t = useTranslations('admin.tax.rules');
  const result = outcome.status === 'passed' || outcome.status === 'failed' ? outcome.result : null;
  const statusLabel = t(`bulkRun.status.${outcome.status}`);
  const isFailure = outcome.status === 'failed' || outcome.status === 'error';

  return (
    <li className="relative flex gap-4 pb-5 last:pb-0">
      {!isLast && (
        <span
          aria-hidden
          className={`inset-s-[15px] absolute bottom-0 top-8 w-0.5 transition-colors duration-300 ${
            outcome.status === 'passed' ? 'bg-success' : isFailure ? 'bg-destructive' : 'bg-border'
          }`}
        />
      )}
      <span
        className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border ${
          outcome.status === 'passed'
            ? 'border-success bg-success text-success-foreground'
            : isFailure
              ? 'border-destructive bg-destructive/10 text-destructive'
              : isCurrent
                ? 'border-primary bg-background text-primary ring-primary/10 ring-4'
                : 'border-border bg-muted text-muted-foreground'
        }`}
        aria-hidden
      >
        {outcome.status === 'running' || isCurrent ? (
          <Spinner className="size-4" />
        ) : outcome.status === 'passed' ? (
          <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4" />
        ) : outcome.status === 'failed' || outcome.status === 'error' ? (
          <HugeiconsIcon icon={CancelCircleIcon} className="size-4" />
        ) : (
          <span className="size-2 rounded-full border border-current" />
        )}
      </span>

      <div className="min-w-0 flex-1 space-y-2 pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="wrap-break-word text-sm font-medium">{testCase.name}</h3>
            {testCase.isErrorTest && (
              <p className="text-muted-foreground mt-1 text-xs">{t('bulkRun.errorScenario')}</p>
            )}
          </div>
          <Badge
            variant={isFailure ? 'destructive' : 'outline'}
            className={`shrink-0 rounded-sm ${
              outcome.status === 'passed' ? 'border-success/30 bg-success/10 text-success' : ''
            }`}
          >
            {statusLabel}
          </Badge>
        </div>

        <details
          className="border-border/70 border-t pt-2"
          open={outcome.status === 'failed' || outcome.status === 'error'}
        >
          <summary className="text-muted-foreground cursor-pointer text-xs font-medium">
            {t('bulkRun.details')}
          </summary>
          <div className="mt-3 space-y-3">
            <TaxJsonValuePreview
              label={t('bulkRun.inputs')}
              value={toJsonPreviewValue(testCase.inputs)}
              valueTone="input"
              showCopyButton={false}
            />
            <TaxJsonValuePreview
              label={t('bulkRun.expected')}
              value={toJsonPreviewValue(testCase.expected)}
              valueTone="expected"
              showCopyButton={false}
            />

            {result &&
              (result.isErrorTest ? (
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">{t('bulkRun.expectedError')}</dt>
                    <dd className="wrap-break-word font-mono">{result.expectedError ?? '—'}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">{t('bulkRun.actualError')}</dt>
                    <dd className="wrap-break-word font-mono">{result.actualError ?? '—'}</dd>
                  </div>
                </dl>
              ) : (
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">{t('bulkRun.expectedAmount')}</dt>
                    <dd className="wrap-break-word font-mono tabular-nums">
                      {result.expectedAmount ?? '—'}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">{t('bulkRun.actualAmount')}</dt>
                    <dd className="wrap-break-word font-mono tabular-nums">
                      {result.actualAmount ?? '—'}
                    </dd>
                  </div>
                </dl>
              ))}

            {result && (
              <>
                <TaxJsonValuePreview
                  label={t('bulkRun.actualOutputs')}
                  value={toJsonPreviewValue(result.actualOutputs)}
                  showCopyButton={false}
                />
                {result.explanation.length ? (
                  <TaxExplanationPreview
                    label={t('bulkRun.explanation')}
                    steps={result.explanation}
                  />
                ) : (
                  <p className="text-muted-foreground text-xs">{t('bulkRun.noExplanation')}</p>
                )}
              </>
            )}

            {outcome.status === 'error' && (
              <p className="text-destructive wrap-break-word text-sm">{outcome.error}</p>
            )}
          </div>
        </details>
      </div>
    </li>
  );
}
