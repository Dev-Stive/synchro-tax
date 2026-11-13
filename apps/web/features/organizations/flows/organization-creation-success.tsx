'use client';

import type { ReactNode } from 'react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { MyOrganization } from '@/features/me/organizations/api';
import { Link } from '@/i18n/navigation';
import { dashboardPaths } from '@/lib/constants/routes';
import { organizationPath } from '@/lib/utils/organization-path';
import { Button } from '@workspace/ui/components/button';

export const ORGANIZATION_CREATION_SUCCESS_KEY = 'guc:organization-onboarding:success:v1';

const SUCCESS_RECEIPT_TTL_MS = 10 * 60 * 1000;
const REDIRECT_DELAY_SECONDS = 8;

type ReceiptVerification = 'checking' | 'valid' | 'invalid';

function verifyCreationReceipt(
  organizationId: string,
  userId: string,
  receipt: string,
): Exclude<ReceiptVerification, 'checking'> {
  try {
    const saved = window.sessionStorage.getItem(ORGANIZATION_CREATION_SUCCESS_KEY);
    if (!saved) return 'invalid';

    const value: unknown = JSON.parse(saved);
    if (
      typeof value !== 'object' ||
      value === null ||
      !('organizationId' in value) ||
      !('userId' in value) ||
      !('receipt' in value) ||
      !('createdAt' in value) ||
      value.organizationId !== organizationId ||
      value.userId !== userId ||
      value.receipt !== receipt ||
      typeof value.createdAt !== 'number' ||
      Date.now() < value.createdAt ||
      Date.now() - value.createdAt > SUCCESS_RECEIPT_TTL_MS
    ) {
      return 'invalid';
    }

    return 'valid';
  } catch (cause) {
    console.error('Unable to verify the organization creation receipt.', cause);
    return 'invalid';
  }
}

const getServerReceiptVerification = () => 'checking' as const;

function createReceiptVerificationStore(organizationId: string, userId: string, receipt: string) {
  const snapshot =
    typeof window === 'undefined'
      ? getServerReceiptVerification()
      : verifyCreationReceipt(organizationId, userId, receipt);

  return {
    subscribe: () => () => {},
    getSnapshot: () => snapshot,
    getServerSnapshot: getServerReceiptVerification,
  };
}

interface OrganizationCreationSuccessProps {
  organization: MyOrganization;
  userId: string;
  receipt: string;
  selectionFailed: boolean;
  fallback: ReactNode;
}

export function OrganizationCreationSuccess({
  organization,
  userId,
  receipt,
  selectionFailed,
  fallback,
}: OrganizationCreationSuccessProps) {
  const t = useTranslations('organizations.onboarding.success');
  const router = useRouter();
  const receiptStore = useMemo(
    () => createReceiptVerificationStore(organization.id, userId, receipt),
    [organization.id, receipt, userId],
  );
  const verification = useSyncExternalStore(
    receiptStore.subscribe,
    receiptStore.getSnapshot,
    receiptStore.getServerSnapshot,
  );
  const [secondsRemaining, setSecondsRemaining] = useState(REDIRECT_DELAY_SECONDS);

  useEffect(() => {
    if (verification !== 'valid') return;
    try {
      window.sessionStorage.removeItem(ORGANIZATION_CREATION_SUCCESS_KEY);
    } catch (cause) {
      console.error('Unable to consume the organization creation receipt.', cause);
    }
  }, [verification]);

  useEffect(() => {
    if (verification !== 'valid') return;

    const timer = window.setInterval(() => {
      setSecondsRemaining((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verification]);

  useEffect(() => {
    if (verification !== 'valid' || secondsRemaining > 0) return;
    router.replace(organizationPath(organization));
  }, [organization, router, secondsRemaining, verification]);

  if (verification === 'invalid') {
    return fallback;
  }

  if (verification === 'checking') {
    return (
      <section
        aria-busy="true"
        aria-live="polite"
        className="flex min-h-[65svh] flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <span className="border-primary/20 border-t-primary size-10 animate-spin rounded-full border-4" />
        <p className="text-muted-foreground text-sm">{t('verifying')}</p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="organization-created-title"
      className="mx-auto flex min-h-[70svh] w-full max-w-3xl items-center justify-center px-4 py-10"
    >
      <div className="w-full overflow-hidden">
        <div className="bg-linear-to-br via-background to-primary/10 from-emerald-500/10 px-6 py-10 text-center sm:px-12 sm:py-14">
          <span className="bg-emerald-500/12 mx-auto flex size-20 items-center justify-center rounded-full text-emerald-600 ring-8 ring-emerald-500/5">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-11" aria-hidden />
          </span>
          <p className="text-primary mt-7 text-xs font-bold uppercase tracking-[0.16em]">
            {t('eyebrow')}
          </p>
          <h1
            id="organization-created-title"
            className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            {t('title')}
          </h1>
          <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-sm leading-6 sm:text-base">
            {t('description', { name: organization.displayName })}
          </p>
        </div>

        <div className="space-y-5 px-6 pb-8 sm:px-12 sm:pb-10">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="bg-muted/50 rounded-xl p-4">
              <dt className="text-muted-foreground text-xs">{t('organizationLabel')}</dt>
              <dd className="text-foreground mt-1 truncate font-semibold">
                {organization.displayName}
              </dd>
            </div>
            <div className="bg-muted/50 rounded-xl p-4">
              <dt className="text-muted-foreground text-xs">{t('accessLabel')}</dt>
              <dd className="text-foreground mt-1 font-semibold">{t('ownerRole')}</dd>
            </div>
          </dl>

          {selectionFailed && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
              {t('selectionWarning')}
            </p>
          )}

          <p className="text-muted-foreground text-center text-sm" aria-live="polite">
            {t('redirecting', { seconds: secondsRemaining })}
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              type="button"
              onClick={() => router.replace(organizationPath(organization))}
              className="h-12 rounded-xl px-6"
            >
              {t('openWorkspace')}
            </Button>
            <Button
              render={<Link href={dashboardPaths.home} />}
              variant="outline"
              className="h-12 rounded-xl px-6"
            >
              {t('backToOrganizations')}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
