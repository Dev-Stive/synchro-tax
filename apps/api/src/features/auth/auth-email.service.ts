import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { I18nService } from '../../common/i18n/i18n.service';
import type { AppConfiguration } from '../../config/configuration';
import { EmailGatewayService } from '../../integrations/email-gateway/email-gateway.service.js';
import { describeUserAgent } from './user-agent.js';

const COMMON_TEXT_KEYS = [
  'footerTagline',
  'footerAutoNote',
  'footerRights',
  'aboutLabel',
  'contactLabel',
  'termsLabel',
  'privacyLabel',
  'legalLabel',
  'helpLabel',
  'supportNote',
  'detailsLabel',
  'dateLabel',
  'deviceLabel',
  'ipLabel',
  'locationLabel',
  'providerLabel',
  'unknownValue',
  'unknownDevice',
  'unknownBrowser',
  'unknownOs',
] as const;

const TEMPLATE_TEXT_KEYS = {
  'verify-code': [
    'subject',
    'preheader',
    'badgeVerify',
    'title',
    'greeting',
    'bodyLine1',
    'codeLabel',
    'expiresLabel',
    'maxAttemptsLabel',
    'orLabel',
    'linkCtaLabel',
    'linkFallbackText',
    'disclaimerTitle',
    'disclaimerBody',
  ],
  'password-reset-code': [
    'subject',
    'preheader',
    'title',
    'greeting',
    'bodyLine1',
    'codeLabel',
    'expiresLabel',
    'maxAttemptsLabel',
    'orLabel',
    'linkCtaLabel',
    'linkFallbackText',
    'disclaimerTitle',
    'disclaimerBody',
  ],
  'password-reset-success': [
    'subject',
    'preheader',
    'badgeSuccess',
    'title',
    'greeting',
    'bodyLine1',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  welcome: [
    'subject',
    'preheader',
    'badgeWelcome',
    'title',
    'bodyLine1',
    'step1',
    'step2',
    'step3',
    'step4',
    'ctaLabel',
    'supportNote',
  ],
  'oauth-provider-linked': [
    'subject',
    'preheader',
    'badgeLinked',
    'title',
    'greeting',
    'bodyLine1',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'oauth-provider-unlinked': [
    'subject',
    'preheader',
    'badgeUnlinked',
    'title',
    'greeting',
    'bodyLine1',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'login-new-device': [
    'subject',
    'preheader',
    'badgeNewDevice',
    'title',
    'greeting',
    'bodyLine1',
    'sessionsLabel',
    'activeSessions',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'account-locked': [
    'subject',
    'preheader',
    'badgeLocked',
    'title',
    'greeting',
    'bodyLine1',
    'maxAttemptsLabel',
    'maxAttempts',
    'unlockTimeLabel',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'password-changed': [
    'subject',
    'preheader',
    'badgeChanged',
    'title',
    'greeting',
    'bodyLine1',
    'sessionsRevokedLabel',
    'sessionsRevoked',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'mfa-enabled': [
    'subject',
    'preheader',
    'badgeMfaEnabled',
    'title',
    'greeting',
    'bodyLine1',
    'methodLabel',
    'method',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'mfa-disabled': [
    'subject',
    'preheader',
    'badgeMfaDisabled',
    'title',
    'greeting',
    'bodyLine1',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
    'supportNote',
  ],
  'email-change-notify': [
    'subject',
    'preheader',
    'badgeChangeNotice',
    'title',
    'greeting',
    'bodyLine1',
    'oldValueLabel',
    'newValueLabel',
    'expiresLabel',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
  ],
  'email-change-verify': [
    'subject',
    'preheader',
    'badgeVerify',
    'title',
    'greeting',
    'bodyLine1',
    'codeLabel',
    'expiresLabel',
    'maxAttemptsLabel',
    'orLabel',
    'linkCtaLabel',
    'linkFallbackText',
    'disclaimerTitle',
    'disclaimerBody',
  ],
  'phone-change-notify': [
    'subject',
    'preheader',
    'badgeChangeNotice',
    'title',
    'greeting',
    'bodyLine1',
    'oldValueLabel',
    'newValueLabel',
    'expiresLabel',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
  ],
  'phone-change-verify': [
    'subject',
    'preheader',
    'badgeVerify',
    'title',
    'greeting',
    'bodyLine1',
    'codeLabel',
    'expiresLabel',
    'maxAttemptsLabel',
    'orLabel',
    'linkCtaLabel',
    'linkFallbackText',
    'disclaimerTitle',
    'disclaimerBody',
  ],
  'email-change-confirmed': [
    'subject',
    'preheader',
    'badgeConfirmed',
    'title',
    'greeting',
    'bodyLine1',
    'detailsLabel',
    'dateLabel',
    'oldValueLabel',
    'newValueLabel',
    'sessionsRevokedLabel',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
  ],
  'phone-change-confirmed': [
    'subject',
    'preheader',
    'badgeConfirmed',
    'title',
    'greeting',
    'bodyLine1',
    'detailsLabel',
    'dateLabel',
    'oldValueLabel',
    'newValueLabel',
    'sessionsRevokedLabel',
    'disclaimerTitle',
    'disclaimerBody',
    'ctaLabel',
  ],
} as const;

export type AuthEmailTemplate = keyof typeof TEMPLATE_TEXT_KEYS;

export interface SendAuthEmailInput {
  template: AuthEmailTemplate;
  to: string;
  locale: string;
  data?: Record<string, unknown>;
  translationParams?: Record<string, string | number>;
}

@Injectable()
export class AuthEmailService {
  private readonly logger = new Logger(AuthEmailService.name);
  private readonly appUrl: string;
  private readonly logoUrl =
    'https://cdn.droptocdn.com/files/a3a696d0-1b92-439e-a5e4-07c253dbc330/Logo_GUC_du_Cameroun_en_bleu_et_or.png';

  constructor(
    private readonly emailGateway: EmailGatewayService,
    private readonly i18n: I18nService,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.appUrl = config
      .get('http.publicUrl', { infer: true })
      .replace(/\/+$/, '');
  }

  async send(input: SendAuthEmailInput): Promise<boolean> {
    const locale =
      this.i18n.getSupportedLocales().find((item) => item === input.locale) ??
      this.i18n.getDefaultLocale();
    const translationParams = input.translationParams ?? {};
    const common = Object.fromEntries(
      COMMON_TEXT_KEYS.map((key) => [
        key,
        this.i18n.translate(
          `emails.auth.common.${key}`,
          locale,
          translationParams,
        ),
      ]),
    );
    const templateTexts = Object.fromEntries(
      TEMPLATE_TEXT_KEYS[input.template].map((key) => [
        key,
        this.i18n.translate(
          `emails.auth.templates.${input.template}.${key}`,
          locale,
          translationParams,
        ),
      ]),
    );
    const data = input.data ?? {};
    const vars = {
      appName: 'GUC',
      appFullName: 'Guichet Unique du Contribuable',
      appUrl: this.appUrl,
      logoUrl: this.logoUrl,
      locale,
      direction: locale === 'ar' ? 'rtl' : 'ltr',
      year: new Date().getFullYear().toString(),
      aboutUrl: this.localizedUrl('/about', locale),
      helpUrl: this.localizedUrl('/help', locale),
      contactUrl: this.localizedUrl('/contact', locale),
      termsUrl: this.localizedUrl('/legal/terms', locale),
      privacyUrl: this.localizedUrl('/legal/privacy', locale),
      legalUrl: this.localizedUrl('/legal', locale),
      loginUrl: this.localizedUrl('/login', locale),
      preferencesUrl: this.localizedUrl('/me/preferences', locale),
      unsubscribeUrl: this.localizedUrl('/me/preferences', locale),
      connectionsUrl: this.localizedUrl('/me/security', locale),
      securityUrl: this.localizedUrl('/me/security', locale),
      passwordForgotUrl: this.localizedUrl('/password/forgot', locale),
      linkedinUrl: 'https://www.linkedin.com/company/guc-cameroun',
      twitterUrl: 'https://x.com/guc_cameroun',
      facebookUrl: 'https://www.facebook.com/guc.cameroun',
      ...common,
      ...data,
      ...templateTexts,
    };
    const subject = String(templateTexts.subject);
    const result = await this.emailGateway.send({
      to: input.to,
      subject,
      templateCode: `auth/${input.template}`,
      vars,
    });

    if (result.status !== 'sent') {
      this.logger.warn(
        `Auth email delivery failed (template=${input.template}, ` +
          `to=${maskEmail(input.to)}, status=${result.status}, ` +
          `code=${result.error?.code}, correlation=${result.correlationId})`,
      );
    }

    return result.status === 'sent';
  }

  async sendNewDeviceNotification(input: {
    to: string;
    locale: string;
    fullName: string;
    ipAddress: string | null;
    userAgent: string | null;
    activeSessions: number;
  }): Promise<boolean> {
    const firstName = input.fullName.trim().split(/\s+/)[0] ?? input.fullName;
    const dateLocale =
      Intl.DateTimeFormat.supportedLocalesOf([input.locale])[0] ??
      this.i18n.getDefaultLocale();
    return this.send({
      template: 'login-new-device',
      to: input.to,
      locale: input.locale,
      translationParams: {
        firstName,
        count: input.activeSessions,
      },
      data: {
        occurredAt: new Date().toLocaleString(dateLocale, {
          timeZone: 'Africa/Douala',
          dateStyle: 'long',
          timeStyle: 'short',
        }),
        deviceName:
          describeUserAgent(input.userAgent) ??
          this.commonText('unknownDevice', input.locale),
        ipAddress:
          input.ipAddress ?? this.commonText('unknownValue', input.locale),
        location: this.commonText('unknownValue', input.locale),
      },
    });
  }

  commonText(key: string, locale: string): string {
    const supportedLocale =
      this.i18n.getSupportedLocales().find((item) => item === locale) ??
      this.i18n.getDefaultLocale();
    return this.i18n.translate(`emails.auth.common.${key}`, supportedLocale);
  }

  localizedUrl(path: string, locale: string): string {
    const supportedLocale =
      this.i18n.getSupportedLocales().find((item) => item === locale) ??
      this.i18n.getDefaultLocale();
    return `${this.appUrl}/${supportedLocale}${path.startsWith('/') ? path : `/${path}`}`;
  }
}

function maskEmail(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 1) return '***';
  return `${email.slice(0, 2)}***${email.slice(atIndex)}`;
}
