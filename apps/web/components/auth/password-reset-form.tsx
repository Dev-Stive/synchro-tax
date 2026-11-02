'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageSquareText,
  Phone,
  ShieldCheck,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { getProblemMessage } from '@/lib/api/errors';

type RecoveryChannel = 'sms' | 'email';

const PASSWORD_RULES = [
  { key: 'length', test: (value: string) => value.length >= 12 },
  {
    key: 'case',
    test: (value: string) => /[A-Z]/.test(value) && /[a-z]/.test(value),
  },
  { key: 'digit', test: (value: string) => /[0-9]/.test(value) },
  { key: 'special', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function PasswordResetForm() {
  const t = useTranslations('auth.errors');
  const formT = useTranslations('auth.resetForm');
  const [channel, setChannel] = useState<RecoveryChannel>('sms');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordScore = PASSWORD_RULES.filter((rule) => rule.test(newPassword)).length;

  async function handleRequestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const trimmedContact = contact.trim();
    const isEmail = channel === 'email';
    const validContact = isEmail
      ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedContact)
      : /^\+[1-9]\d{7,14}$/.test(trimmedContact);

    if (!validContact) {
      setError(isEmail ? t('invalidEmail') : t('invalidPhone'));
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'accept-language': document.documentElement.lang || 'fr',
        },
        body: JSON.stringify(isEmail ? { email: trimmedContact } : { phoneE164: trimmedContact }),
      });

      if (!response.ok) {
        const result: unknown = await response.json().catch(() => null);
        const apiMessage = getProblemMessage(result);
        setError(
          apiMessage ??
            (response.status === 429
              ? t('tooManyResetRequests')
              : response.status >= 500
                ? t('serviceUnavailable')
                : t('requestNotProcessed')),
        );
        return;
      }

      setContact(trimmedContact);
      setStep(2);
    } catch {
      setError(t('serviceUnavailable'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (passwordScore !== PASSWORD_RULES.length) {
      setError(t('passwordRequirements'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('passwordsMismatch'));
      return;
    }

    setIsSubmitting(true);
    const isEmail = channel === 'email';

    try {
      const response = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'accept-language': document.documentElement.lang || 'fr',
        },
        body: JSON.stringify({
          ...(isEmail ? { email: contact } : { phoneE164: contact }),
          code,
          newPassword,
        }),
      });

      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const apiMessage = getProblemMessage(result);
        const apiCode = isRecord(result) ? result.code : undefined;
        if (response.status === 429) {
          setError(apiMessage ?? t('tooManyVerificationAttempts'));
        } else if (apiCode === 'auth.password_weak') {
          setError(apiMessage ?? t('passwordWeak'));
        } else {
          setError(apiMessage ?? t('verificationCodeInvalid'));
        }
        return;
      }

      setStep(3);
    } catch {
      setError(t('serviceUnavailable'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <PasswordResetSteps activeStep={step} className="mb-5" />
      {step === 1 && (
        <form className="space-y-6" onSubmit={handleRequestCode}>
          <div className="flex items-start gap-4 border-b border-[#e2e8f0] bg-[#eff4ff]/60 p-5 sm:-mx-7 sm:-mt-7 sm:px-7 sm:py-6">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#123b63] text-white">
              <LockKeyhole aria-hidden="true" className="size-5" />
            </span>
            <div>
              <span className="inline-flex rounded bg-[#dce9ff] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#123b63]">
                {formT('accountRecovery')}
              </span>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#002546]">
                {formT('heading')}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#526174]">
                {formT('accountInstructions')}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#002546]">{formT('chooseChannel')}</h3>
              <span className="text-xs text-[#64748b]">{formT('oneContactRequired')}</span>
            </div>
            <label
              className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition ${
                channel === 'sms'
                  ? 'border-[#9acbff] bg-[#eff4ff]'
                  : 'border-[#e2e8f0] bg-white hover:bg-[#f8faff]'
              }`}
            >
              <input
                checked={channel === 'sms'}
                className="mt-1 size-4 accent-[#00629f]"
                name="recovery-channel"
                onChange={() => {
                  setChannel('sms');
                  setContact('');
                  setError(null);
                }}
                type="radio"
                value="sms"
              />
              <MessageSquareText
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-[#00629f]"
              />
              <span>
                <span className="block text-sm font-semibold text-[#002546]">{formT('phone')}</span>
                <span className="mt-1 block text-xs leading-5 text-[#64748b]">
                  {formT('useRegisteredPhone')}
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition ${
                channel === 'email'
                  ? 'border-[#9acbff] bg-[#eff4ff]'
                  : 'border-[#e2e8f0] bg-white hover:bg-[#f8faff]'
              }`}
            >
              <input
                checked={channel === 'email'}
                className="mt-1 size-4 accent-[#00629f]"
                name="recovery-channel"
                onChange={() => {
                  setChannel('email');
                  setContact('');
                  setError(null);
                }}
                type="radio"
                value="email"
              />
              <Mail aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#00629f]" />
              <span>
                <span className="block text-sm font-semibold text-[#002546]">{formT('email')}</span>
                <span className="mt-1 block text-xs leading-5 text-[#64748b]">
                  {formT('useRegisteredEmail')}
                </span>
              </span>
            </label>
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-[#1b2939]"
              htmlFor="reset-contact"
            >
              {channel === 'email' ? formT('email') : formT('phone')} *
            </label>
            <div className="relative">
              {channel === 'email' ? (
                <Mail
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
                />
              ) : (
                <Phone
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
                />
              )}
              <input
                autoComplete={channel === 'email' ? 'email' : 'tel'}
                className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-3 pl-10 pr-4 text-sm text-[#0b1c30] outline-none transition focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
                id="reset-contact"
                key={channel}
                onChange={(event) => setContact(event.target.value)}
                placeholder={
                  channel === 'email' ? formT('emailPlaceholder') : formT('phonePlaceholder')
                }
                required
                type={channel === 'email' ? 'email' : 'tel'}
                value={contact}
              />
            </div>
            <p className="mt-2 text-xs leading-5 text-[#64748b]">{formT('contactHint')}</p>
          </div>

          {error && <FormError message={error} />}

          <button
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00629f] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004a79] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629f] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <ArrowRight aria-hidden="true" className="size-4" />
            )}
            {isSubmitting ? formT('sending') : formT('requestReset')}
          </button>
          <p
            aria-live="polite"
            className="rounded-lg bg-[#eff4ff] p-3 text-xs leading-5 text-[#475569]"
          >
            {formT('requestPrivacy')}
          </p>
        </form>
      )}

      {step === 2 && (
        <form className="space-y-6" onSubmit={handleConfirmReset}>
          <div className="flex items-start gap-4 border-b border-[#e2e8f0] bg-[#eff4ff]/60 p-5 sm:-mx-7 sm:-mt-7 sm:px-7 sm:py-6">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#123b63] text-white">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#00629f]">
                {formT('step2')}
              </span>
              <h2 className="mt-2 text-xl font-semibold text-[#002546]">{formT('enterCode')}</h2>
              <p className="mt-2 text-sm leading-6 text-[#526174]">
                {channel === 'email'
                  ? formT('requestRecordedEmail')
                  : formT('requestRecordedPhone')}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
            {formT('deliveryUnavailable')}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-[#1b2939]" htmlFor="reset-code">
              {formT('codeLabel')} *
            </label>
            <input
              autoComplete="one-time-code"
              className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] px-4 py-3 text-lg tracking-[0.3em] text-[#002546] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
              id="reset-code"
              inputMode="numeric"
              maxLength={6}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              pattern="[0-9]{6}"
              placeholder="000000"
              required
              value={code}
            />
          </div>

          <PasswordInput
            id="new-password"
            label={formT('newPassword')}
            onChange={setNewPassword}
            show={showPassword}
            onToggle={() => setShowPassword((value) => !value)}
            value={newPassword}
          />
          <div>
            <label
              className="mb-2 block text-sm font-medium text-[#1b2939]"
              htmlFor="confirm-new-password"
            >
              {formT('confirmNewPassword')} *
            </label>
            <input
              autoComplete="new-password"
              className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] px-4 py-3 text-sm text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
              id="confirm-new-password"
              maxLength={128}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </div>

          <PasswordStrength value={newPassword} score={passwordScore} />
          {error && <FormError message={error} />}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              className="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-[#475569] hover:bg-[#eff4ff]"
              onClick={() => {
                setError(null);
                setStep(1);
              }}
              type="button"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              {formT('changeContact')}
            </button>
            <button
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#00629f] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#004a79] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629f] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting || code.length !== 6 || passwordScore !== 4}
              type="submit"
            >
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <KeyRound aria-hidden="true" className="size-4" />
              )}
              {isSubmitting ? formT('updating') : formT('setNewPassword')}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <div className="py-8 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Check aria-hidden="true" className="size-7" />
          </span>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">
            {formT('passwordUpdated')}
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-[#002546]">{formT('accessReset')}</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#526174]">
            {formT('sessionsRevoked')}
          </p>
          <Link
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#00629f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#004a79]"
            href="/login"
          >
            {formT('backToLogin')} <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}
    </div>
  );
}

export function PasswordResetSteps({
  activeStep,
  className,
}: {
  activeStep: 1 | 2 | 3;
  className?: string;
}) {
  const t = useTranslations('auth.resetForm.steps');
  const steps = [
    { number: 1, title: t('identify'), detail: t('contact') },
    { number: 2, title: t('verify'), detail: t('identity') },
    { number: 3, title: t('password'), detail: t('choosePassword') },
  ] as const;

  return (
    <ol
      className={`grid gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4 sm:grid-cols-3 sm:p-5 ${className ?? ''}`}
    >
      {steps.map((step) => {
        const isActive = step.number === activeStep;
        const isComplete = step.number < activeStep;
        return (
          <li
            className={`flex items-start gap-3 rounded-lg p-3 ${
              isActive ? 'bg-[#eff4ff]' : 'bg-[#f8faff]'
            }`}
            key={step.number}
          >
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-bold ${
                isActive
                  ? 'bg-[#002546] text-white'
                  : isComplete
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-[#dce9ff] text-[#475569]'
              }`}
            >
              {isComplete ? <Check aria-hidden="true" className="size-4" /> : step.number}
            </span>
            <span>
              <span
                className={`block text-sm font-semibold ${isActive ? 'text-[#002546]' : 'text-[#475569]'}`}
              >
                {step.title}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-[#64748b]">{step.detail}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function RecoveryGuidance() {
  const t = useTranslations('auth.resetForm.guidance');

  return (
    <aside className="space-y-4">
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.04)]">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
            <CircleHelp aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-700">
              {t('specialCase')}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#002546]">{t('noContactAccess')}</h2>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-[#526174]">{t('contactRecovery')}</p>
        <div className="mt-4 rounded-lg bg-[#eff4ff] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#123b63]">
            {t('prepareRequest')}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm leading-5 text-[#526174]">
            <li>{t('documentOne')}</li>
            <li>{t('documentTwo')}</li>
          </ul>
        </div>
        <p className="mt-4 text-xs leading-5 text-[#64748b]">{t('notVerified')}</p>
      </section>

      <section className="rounded-xl bg-[#002546] p-5 text-white shadow-[0_4px_12px_rgba(18,59,99,0.12)]">
        <div className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-5 text-[#a6c9f9]" />
          <h2 className="text-base font-semibold">{t('securityTitle')}</h2>
        </div>
        <ul className="mt-4 space-y-3 text-sm leading-5 text-[#d3e4ff]">
          <li className="flex gap-2">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#a6c9f9]" />
            {t('securityOne')}
          </li>
          <li className="flex gap-2">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#a6c9f9]" />
            {t('securityTwo')}
          </li>
        </ul>
        <Link
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/15"
          href="/support"
        >
          {t('contact')} <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>
    </aside>
  );
}

function PasswordInput({
  id,
  label,
  onChange,
  onToggle,
  show,
  value,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  onToggle: () => void;
  show: boolean;
  value: string;
}) {
  const t = useTranslations('auth.registration.passwordVisibility');

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-[#1b2939]" htmlFor={id}>
        {label} *
      </label>
      <div className="relative">
        <KeyRound
          aria-hidden="true"
          className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
        />
        <input
          autoComplete="new-password"
          className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-3 pl-10 pr-12 text-sm text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
          id={id}
          maxLength={128}
          onChange={(event) => onChange(event.target.value)}
          required
          type={show ? 'text' : 'password'}
          value={value}
        />
        <button
          aria-label={show ? t('hide') : t('show')}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748b] hover:text-[#002546]"
          onClick={onToggle}
          type="button"
        >
          {show ? (
            <EyeOff aria-hidden="true" className="size-4" />
          ) : (
            <Eye aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>
    </div>
  );
}

function PasswordStrength({ value, score }: { value: string; score: number }) {
  const t = useTranslations('auth.resetForm');

  return (
    <section aria-label={t('criteriaLabel')} className="rounded-lg bg-[#eff4ff] p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
          {t('passwordStrength')}
        </span>
        <span className="text-xs font-semibold text-[#00629f]">
          {value.length === 0 ? t('incomplete') : t('criteriaCount', { count: score })}
        </span>
      </div>
      <div aria-hidden="true" className="mt-3 grid grid-cols-4 gap-1">
        {PASSWORD_RULES.map((rule, index) => (
          <span
            className={`h-1 rounded-full ${index < score ? 'bg-[#00629f]' : 'bg-[#cbd5e1]'}`}
            key={rule.key}
          />
        ))}
      </div>
      <ul className="mt-3 grid gap-2 text-xs text-[#526174] sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => (
          <li className="flex items-center gap-2" key={rule.key}>
            <Check
              aria-hidden="true"
              className={`size-3.5 ${rule.test(value) ? 'text-emerald-700' : 'text-[#94a3b8]'}`}
            />
            {t(`passwordRules.${rule.key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <p
      aria-live="polite"
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
      role="alert"
    >
      {message}
    </p>
  );
}
