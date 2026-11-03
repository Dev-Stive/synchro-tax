'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CircleHelp,
  FileCheck2,
  Gavel,
  KeyRound,
  Landmark,
  Mail,
  Network,
  Phone,
  Shield,
  UserRound,
  Eye,
  EyeOff,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';

const PROFILE_TYPES = [
  {
    id: 'company',
    icon: Building2,
  },
  {
    id: 'independent',
    icon: UserRound,
  },
  {
    id: 'agent',
    icon: Gavel,
  },
] as const;

const IMAGE_URL =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDvRrDesdD5zK6BXtQGSMrA-Wl0xut_pHv1wsL0OB9MhaYlBihTLt8sfodHk5kZTbcQ6YqsAWDqWxvnQTyGbKPyy5lgHslf1TTpY8ngUT2dav_w-EN5LNYGBZUr8H8JXfXNWLdc7Au4pe4WYM2Gg8EoRLEbGyGtByjGU6YGsTW4dVQ21jLOwHCWiQF_IJsGan5OSJ2YcY2WjtB3U4V0rkSEI_RzlpNNsW65GQAtnKfBR8HVDez86DF8';

const PASSWORD_RULES = [
  { key: 'length', test: (value: string) => value.length >= 8 },
  { key: 'uppercase', test: (value: string) => /[A-Z]/.test(value) },
  { key: 'digit', test: (value: string) => /\d/.test(value) },
  { key: 'symbol', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
] as const;

const DEMO_BENEFITS: { icon: LucideIcon; key: 'privacy' | 'demo' | 'services' }[] = [
  {
    icon: Shield,
    key: 'privacy',
  },
  {
    icon: FileCheck2,
    key: 'demo',
  },
  {
    icon: Network,
    key: 'services',
  },
];

export function RegisterForm() {
  const t = useTranslations('auth.registration');
  const [profile, setProfile] = useState<(typeof PROFILE_TYPES)[number]['id']>('company');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const passwordScore = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (passwordScore < PASSWORD_RULES.length) {
      setNotice(t('passwordCriteriaNotice'));
      return;
    }

    if (password !== confirmation) {
      setNotice(t('passwordMismatch'));
      return;
    }

    setNotice(t('prototypeResult'));
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#00629f]">
            {t('step')}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#002546]">{t('selectProfile')}</h2>
        </div>
        <Building2 aria-hidden="true" className="size-5 text-[#00629f]" />
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {PROFILE_TYPES.map((item) => {
          const Icon = item.icon;
          const isSelected = item.id === profile;
          return (
            <button
              aria-pressed={isSelected}
              className={`rounded-lg border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629f] ${
                isSelected
                  ? 'border-[#00629f] bg-[#eff4ff] shadow-sm'
                  : 'border-[#e2e8f0] bg-white hover:border-[#9acbff]'
              }`}
              key={item.id}
              onClick={() => setProfile(item.id)}
              type="button"
            >
              <span className="flex items-center justify-between">
                <span className="flex size-8 items-center justify-center rounded-md bg-[#dce9ff] text-[#123b63]">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span
                  className={`flex size-4 items-center justify-center rounded-full border ${
                    isSelected ? 'border-[#002546] bg-[#002546]' : 'border-[#cbd5e1]'
                  }`}
                >
                  {isSelected && <span className="size-1.5 rounded-full bg-white" />}
                </span>
              </span>
              <span className="mt-2 block text-sm font-semibold text-[#002546]">
                {t(`profileTypes.${item.id}.title`)}
              </span>
              <span className="mt-1 block min-h-9 text-xs leading-4 text-[#64748b]">
                {t(`profileTypes.${item.id}.description`)}
              </span>
              <span className="mt-2 inline-flex items-center gap-1 rounded bg-[#dce9ff] px-2 py-1 text-[10px] font-medium text-[#123b63]">
                <Shield aria-hidden="true" className="size-3" />
                {t(`profileTypes.${item.id}.detail`)}
              </span>
            </button>
          );
        })}
      </div>

      <section className="space-y-4 border-t border-[#e2e8f0] pt-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#00629f]">
            {t('legalIds')}
          </p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#002546]">{t('registrationData')}</h2>
            <span className="text-xs text-red-700">{t('requiredFields')}</span>
          </div>
        </div>

        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-[#1b2939]"
            htmlFor="register-name"
          >
            {profile === 'independent' ? t('fullName') : t('companyName')} *
          </label>
          <div className="relative">
            <Building2
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
            />
            <input
              autoComplete="name"
              className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-2.5 pl-10 pr-3 text-sm text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
              id="register-name"
              maxLength={200}
              placeholder={
                profile === 'independent' ? t('namePlaceholder') : t('companyPlaceholder')
              }
              required
            />
          </div>
          <p className="mt-1 text-xs text-[#64748b]">{t('nameHint')}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-[#1b2939]"
              htmlFor="register-niu"
            >
              {t('taxId')} *
            </label>
            <div className="relative">
              <Landmark
                aria-hidden="true"
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
              />
              <input
                autoComplete="off"
                className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-2.5 pl-10 pr-3 text-sm uppercase text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
                id="register-niu"
                maxLength={14}
                placeholder="M012345678901A"
                required
              />
            </div>
            <p className="mt-1 text-xs text-[#64748b]">{t('taxIdHint')}</p>
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-[#1b2939]"
              htmlFor="register-rccm"
            >
              {t('registryNumber')} *
            </label>
            <div className="relative">
              <Gavel
                aria-hidden="true"
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
              />
              <input
                autoComplete="off"
                className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-2.5 pl-10 pr-3 text-sm uppercase text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
                id="register-rccm"
                placeholder="RC/DLA/2021/B/1842"
                required
              />
            </div>
            <p className="mt-1 text-xs text-[#64748b]">{t('registryHint')}</p>
          </div>
        </div>

        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-[#1b2939]"
            htmlFor="register-legal-form"
          >
            {t('legalForm')} *
          </label>
          <select
            className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] px-3 py-2.5 text-sm text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
            id="register-legal-form"
            required
          >
            <option value="">{t('chooseLegalForm')}</option>
            <option value="sa">{t('legalForms.sa')}</option>
            <option value="sarl">{t('legalForms.sarl')}</option>
            <option value="sas">{t('legalForms.sas')}</option>
            <option value="branch">{t('legalForms.branch')}</option>
            <option value="gie">{t('legalForms.gie')}</option>
            <option value="individual">{t('legalForms.individual')}</option>
          </select>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#e2e8f0] pt-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#00629f]">
            {t('exchangeSecurity')}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#002546]">{t('contactAndAccess')}</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-[#1b2939]"
              htmlFor="register-email"
            >
              {t('email')} *
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
              />
              <input
                autoComplete="email"
                className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-2.5 pl-10 pr-3 text-sm text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
                id="register-email"
                placeholder={t('emailPlaceholder')}
                required
                type="email"
              />
            </div>
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-[#1b2939]"
              htmlFor="register-phone"
            >
              {t('mobile')} *
            </label>
            <div className="flex overflow-hidden rounded-lg border border-[#dce3ed] bg-[#eff4ff] focus-within:border-[#00629f] focus-within:ring-2 focus-within:ring-[#00629f]/15">
              <span className="flex items-center gap-1 border-r border-[#dce3ed] bg-[#dce9ff] px-3 text-sm font-semibold text-[#123b63]">
                <Phone aria-hidden="true" className="size-4" /> +237
              </span>
              <input
                autoComplete="tel-national"
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-[#0b1c30] outline-none"
                id="register-phone"
                inputMode="tel"
                placeholder={t('phonePlaceholder')}
                required
                type="tel"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <PasswordField
            id="register-password"
            label={t('password')}
            onChange={setPassword}
            show={showPassword}
            onToggle={() => setShowPassword((value) => !value)}
            value={password}
          />
          <PasswordField
            id="register-password-confirm"
            label={t('confirmPassword')}
            onChange={setConfirmation}
            show={showConfirmation}
            onToggle={() => setShowConfirmation((value) => !value)}
            value={confirmation}
          />
        </div>

        <div className="rounded-lg bg-[#eff4ff] p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
              {t('passwordStrength')}
            </span>
            <span className="text-xs font-semibold text-[#00629f]">
              {password.length === 0
                ? t('toComplete')
                : passwordScore === 4
                  ? t('allCriteriaMet')
                  : t('criteriaCount', { count: passwordScore })}
            </span>
          </div>
          <div aria-hidden="true" className="mt-2 grid grid-cols-4 gap-1">
            {PASSWORD_RULES.map((rule, index) => (
              <span
                className={`h-1 rounded-full ${index < passwordScore ? 'bg-[#00629f]' : 'bg-[#cbd5e1]'}`}
                key={rule.key}
              />
            ))}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-1 text-xs text-[#526174]">
            {PASSWORD_RULES.map((rule) => (
              <li className="flex items-center gap-1.5" key={rule.key}>
                <Check
                  aria-hidden="true"
                  className={`size-3.5 ${rule.test(password) ? 'text-emerald-700' : 'text-[#94a3b8]'}`}
                />
                {t(`passwordRules.${rule.key}`)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <label className="flex cursor-pointer scroll-mt-24 items-start gap-3 rounded-lg bg-[#eff4ff] p-3 text-xs leading-5 text-[#475569]">
        <input
          className="mt-0.5 size-4 shrink-0 scroll-mt-24 accent-[#00629f]"
          name="prototypeAcknowledgement"
          required
          type="checkbox"
        />
        <span>{t('prototypeAcknowledgement')}</span>
      </label>

      {notice && (
        <p
          aria-live="polite"
          className="rounded-lg border border-[#9acbff] bg-[#eff4ff] px-3 py-2.5 text-sm leading-5 text-[#123b63]"
          role="status"
        >
          {notice}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-[#e2e8f0] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-[#526174]">
          {t('alreadyAccount')}{' '}
          <Link className="font-semibold text-[#00629f] hover:underline" href="/login">
            {t('signIn')}
          </Link>
        </p>
        <button
          className="inline-flex scroll-mt-24 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004a79] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629f]"
          type="submit"
        >
          {t('preview')}
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </div>
    </form>
  );
}

function PasswordField({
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
  const t = useTranslations('auth.registration');

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[#1b2939]" htmlFor={id}>
        {label} *
      </label>
      <div className="relative">
        <KeyRound
          aria-hidden="true"
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748b]"
        />
        <input
          autoComplete="new-password"
          className="w-full rounded-lg border border-[#dce3ed] bg-[#eff4ff] py-2.5 pl-10 pr-11 text-sm text-[#0b1c30] outline-none focus:border-[#00629f] focus:bg-white focus:ring-2 focus:ring-[#00629f]/15"
          id={id}
          maxLength={200}
          onChange={(event) => onChange(event.target.value)}
          required
          type={show ? 'text' : 'password'}
          value={value}
        />
        <button
          aria-label={show ? t('passwordVisibility.hide') : t('passwordVisibility.show')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#002546]"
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

export function RegistrationAside() {
  const t = useTranslations('auth.registration');

  return (
    <aside className="space-y-4">
      <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.04)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#00629f]">
              {t('journey')}
            </p>
            <h2 className="mt-1 text-base font-semibold text-[#002546]">{t('journeyTitle')}</h2>
          </div>
          <CircleHelp aria-hidden="true" className="size-5 text-[#00629f]" />
        </div>

        <ol className="mt-5 space-y-4">
          {(['information', 'verification', 'details', 'access'] as const).map((key, index) => (
            <li className="relative flex gap-3" key={key}>
              {index < 3 && (
                <span
                  aria-hidden="true"
                  className="absolute left-3 top-7 h-full border-l border-[#dce9ff]"
                />
              )}
              <span
                className={`z-10 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  index === 0 ? 'bg-[#002546] text-white' : 'bg-[#dce9ff] text-[#123b63]'
                }`}
              >
                {index + 1}
              </span>
              <span>
                <span className="block text-sm font-medium text-[#1b2939]">
                  {t(`journeySteps.${key}.title`)}
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-[#64748b]">
                  {t(`journeySteps.${key}.description`)}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-lg bg-[#eff4ff] p-3 text-xs leading-5 text-[#475569]">
          {t('noIntegrations')}
        </p>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_1px_3px_rgba(18,59,99,0.04)]">
        <div
          aria-label={t('illustrationLabel')}
          className="relative h-48 bg-cover bg-center"
          role="img"
          style={{ backgroundImage: `url("${IMAGE_URL}")` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#002546]/90 via-[#002546]/25 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#d3e4ff]">
              {t('illustrationCaption')}
            </span>
            <p className="mt-1 text-sm font-medium">{t('illustrationTitle')}</p>
          </div>
        </div>
        <div className="flex items-start gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[#00629f]">
            <BadgeCheck aria-hidden="true" className="size-5" />
          </span>
          <p className="text-xs leading-5 text-[#64748b]">{t('imageNotice')}</p>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
        {DEMO_BENEFITS.map(({ icon: Icon, key }) => (
          <div
            className="flex items-start gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4"
            key={key}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#eff4ff] text-[#123b63]">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <span>
              <span className="block text-sm font-medium text-[#1b2939]">
                {t(`benefits.${key}Title`)}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-[#64748b]">
                {t(`benefits.${key}Description`)}
              </span>
            </span>
          </div>
        ))}
      </section>
    </aside>
  );
}
