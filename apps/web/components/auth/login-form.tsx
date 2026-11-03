'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, KeyRound, LoaderCircle, Mail, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link, useRouter } from '@/i18n/navigation';
import { getProblemMessage } from '@/lib/api/errors';

export interface LoginFormProps {
  children?: ReactNode;
  organizationSlug?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function LoginForm({ children, organizationSlug }: LoginFormProps) {
  const router = useRouter();
  const t = useTranslations('auth.errors');
  const formT = useTranslations('auth.login');
  const visibilityT = useTranslations('auth.registration.passwordVisibility');
  const verificationT = useTranslations('auth.verification');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [requiresMfa, setRequiresMfa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedIdentifier = identifier.trim();
    const isEmail = trimmedIdentifier.includes('@');
    if (!isEmail && !/^\+[1-9]\d{6,14}$/.test(trimmedIdentifier)) {
      setError(t('invalidLoginIdentifier'));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'accept-language': document.documentElement.lang || 'fr',
        },
        body: JSON.stringify({
          ...(isEmail ? { email: trimmedIdentifier } : { phoneE164: trimmedIdentifier }),
          password,
          ...(requiresMfa ? { mfaCode } : {}),
        }),
      });

      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const apiMessage = getProblemMessage(result);
        const requiresMfa = isRecord(result) && result.requiresMfa === true;
        if (response.status === 401 && requiresMfa) {
          setRequiresMfa(true);
          setError(
            apiMessage ?? (mfaCode ? t('invalidVerificationCode') : t('verificationCodeRequired')),
          );
        } else if (response.status === 429) {
          setError(apiMessage ?? t('tooManyLoginAttempts'));
        } else if (response.status === 403) {
          setError(apiMessage ?? t('accountUnavailable'));
        } else {
          setError(apiMessage ?? t('loginFailed'));
        }
        return;
      }

      router.push(organizationSlug ? `/portal/${organizationSlug}` : '/');
      router.refresh();
    } catch {
      setError(t('serviceUnavailable'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      {children}

      <div>
        <label htmlFor="login-identifier" className="mb-2 block text-sm font-medium text-[#1b2939]">
          {formT('identifier')}
        </label>
        <div className="relative">
          {identifier.includes('@') ? (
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
            autoComplete="username"
            className="w-full rounded-lg border border-[#cbd5e1] bg-white py-3 pl-10 pr-4 text-sm text-[#0b1c30] outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
            id="login-identifier"
            name="identifier"
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder={formT('identifierPlaceholder')}
            required
            type="text"
            value={identifier}
          />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <label htmlFor="login-password" className="text-sm font-medium text-[#1b2939]">
            {formT('password')}
          </label>
          <Link
            className="text-xs font-medium text-[#00629f] hover:underline"
            href="/reset-password"
          >
            {formT('forgotPassword')}
          </Link>
        </div>
        <div className="relative">
          <KeyRound
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
          />
          <input
            autoComplete="current-password"
            className="w-full rounded-lg border border-[#cbd5e1] bg-white py-3 pl-10 pr-12 text-sm text-[#0b1c30] outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
            id="login-password"
            maxLength={200}
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type={showPassword ? 'text' : 'password'}
            value={password}
          />
          <button
            aria-label={showPassword ? visibilityT('hide') : visibilityT('show')}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748b] hover:text-[#002546] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629f]"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
      </div>

      {requiresMfa && (
        <div>
          <label htmlFor="login-mfa" className="mb-2 block text-sm font-medium text-[#1b2939]">
            {verificationT('code')}
          </label>
          <input
            autoComplete="one-time-code"
            className="w-full rounded-lg border border-[#cbd5e1] bg-white px-4 py-3 text-sm tracking-[0.3em] text-[#0b1c30] outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
            id="login-mfa"
            inputMode="numeric"
            maxLength={6}
            name="mfaCode"
            onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            pattern="[0-9]{6}"
            placeholder="000000"
            required
            value={mfaCode}
          />
        </div>
      )}

      {error && (
        <p
          aria-live="polite"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <button
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#002546] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#123b63] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629f] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
        {isSubmitting
          ? formT('submitting')
          : requiresMfa
            ? formT('verifyAndSignIn')
            : formT('submit')}
      </button>
    </form>
  );
}
