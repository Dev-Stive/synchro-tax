/**
 * Rôle : **Flow de création d'organisation** — wizard 8 étapes
 * (Identité → Localisation → Fiscalité → Coordonnées → Vitrine →
 * Images → Apparence → Préférences) construit sur `StepForm`. Chaque
 * étape est une carte collapsible animée (`form-alert` pattern) qui
 * injecte son propre bloc de champs. Validation par étape, contrôlée
 * côté client, avec `isValid` calculé par le flow et passé au
 * `<StepForm>`. Les erreurs de champ n'apparaissent qu'après une
 * tentative de validation de l'étape.
 *
 * **Structure des 8 étapes** (ordre imposé par le schéma de
 * dépendance backend `CreateOrganizationRequest`) :
 *
 *   1. **`identity`** — champs nécessaires pour identifier l'entité :
 *        - `kind` (enum) — immuable après création ;
 *        - `legalName` (≥ 2 chars) — required backend ;
 *        - `tradeName` (optionnel) ;
 *        - `sector` (optionnel).
 *
 *   2. **`location`** — pays CEMAC immuable, région, ville et adresse.
 *
 *   3. **`fiscal`** — centre des impôts et centre fiscal facultatifs.
 *
 *   4. **`contact`** — site web, e-mail et téléphone publics.
 *
 *   5. **`branding`** — présentation Marketplace et slug de la vitrine.
 *
 *   6. **`images`** — logo, image de couverture et fond de connexion.
 *
 *   7. **`appearance`** — texte d’accueil et thème visuel.
 *
 *   8. **`preferences`** — début d’exercice fiscal et revue des
 *      déclarations.
 *
 * Chaque champ expose son aide contextuelle et son exemple dans un
 * dialogue sur desktop ou un drawer sur mobile. Les descriptions et les
 * erreurs de validation restent affichées sous le contrôle concerné.
 * `StepForm` ne présente pas d'indication agrégée par étape.
 *
 * **Champs immuables après création** (cf. schéma backend
 * `CreateOrganizationSchema` + migration `0024`) :
 *   - `kind`, `countryCode`, `baseCurrency` — un `UPDATE` n'est pas
 *     supporté, il faut fermer et recréer l'organisation (traçabilité
 *     fiscale OHADA).
 *
 * **Champs optionnels `nullable`** — le backend accepte `undefined`
 * OU `null` OU `''`. Le flow normalise :
 *   - chaîne vide → omise du body ;
 *   - URL sans scheme → préfixée `https://` ;
 *   - téléphone avec espaces/`()`/`-` → normalisé E.164.
 *
 * ⚠️ **`baseCurrency` non éditable** — dérivé de `countryCode`
 *    (`country.defaultCurrency`) au moment de la soumission. Le
 *    caller n'a pas à le choisir — une org camerounaise est en XAF
 *    par construction. Si le pays n'est pas dans `CEMAC_COUNTRIES`,
 *    `setError(t('unsupportedCountry'))`.
 *
 * ⚠️ **`slug` généré et éditable** — le flow dérive le slug de
 *    `tradeName` (fallback `legalName`) via `toSlug()` à chaque
 *    modification de ces champs. `SlugGeneratorField` permet aussi une
 *    saisie manuelle et propose des suffixes numériques à la régénération.
 *    Seul le serveur peut confirmer l'unicité globale du slug.
 *
 * ⚠️ **Marketplace activée par défaut** — l'utilisateur peut désactiver
 *    la vitrine dans l'étape Branding. Ce choix est restauré avec le
 *    brouillon ; les anciens brouillons sans ce champ restent activés.
 *    La publication est faite après la création de l'organisation. Si
 *    elle échoue, l'organisation reste créée et l'écran de succès donne
 *    accès aux paramètres pour réessayer.
 *
 * ⚠️ **Disposition du parcours** — sur grand écran, le carrousel occupe
 *    la première colonne et le formulaire la seconde, légèrement plus
 *    large pour rapprocher son contenu du centre de l'écran. Sur mobile,
 *    seul le formulaire est affiché.
 *
 * ⚠️ **Disposition des champs** — chaque `FormField` utilise le layout
 *    inline sur écran moyen ou large; sur mobile, le label reste au-dessus
 *    du contrôle pour préserver une largeur de saisie confortable.
 *
 * ⚠️ **Progression de création** — remplace le formulaire par une
 *    timeline des étapes observables (préparation, création serveur,
 *    actualisation de session, activation Marketplace facultative et
 *    ouverture de l’espace). Les opérations
 *    internes du serveur sont présentées ensemble puisqu'elles sont
 *    exécutées dans une seule requête HTTP.
 *
 * ⚠️ **Champs désactivés pendant `isPending`** — le formulaire est
 *    remplacé par la progression pendant la mutation. Les
 *    inputs conservent aussi `disabled={createOrganization.isPending}` en défense
 *    en profondeur lorsqu'ils sont rendus.
 *
 * ⚠️ **Validation côté client — NON-STRICTE** — le flow valide les
 *    format regex (email, phone, URL, slug) pour bloquer les 400
 *    évitables. La validation backend reste la **seule source de
 *    vérité** — un `CreateOrganizationSchema` strict rejette les
 *    valeurs hors format. Le flow affiche `err.problem.detail` dans
 *    `<FormAlert>` si le backend refuse (par exemple,
 *    `marketplace.slug_taken`).
 *
 * ⚠️ **Images Supabase** — les trois ImageInput utilisent le transport
 *    multipart partagé. Un remplacement crée une nouvelle URL HTTPS,
 *    puis supprime l'ancien fichier pour éviter la réutilisation d'une
 *    URL publique fortement mise en cache.
 *
 * ⚠️ **Brouillon de progression** — les champs, l'étape courante, les
 *    étapes terminées/validées et les références d'images sont enregistrés
 *    dans `sessionStorage` après chaque changement. Le brouillon est
 *    restauré avant d'afficher le formulaire, survit au rechargement de
 *    l'onglet pendant 24 heures et est effacé après la création réussie.
 *    Les fichiers eux-mêmes restent stockés par l'API; le brouillon garde
 *    leurs références afin que l'aperçu soit restauré.
 *
 * ⚠️ **i18n — namespace `organizations.onboarding`** — clés
 *    existantes réutilisées (déjà dans `messages/{fr,en,...}.json`) :
 *      - `eyebrow`, `createTitle`, `createDescription` ;
 *      - `identityStep`, `identityStepDescription` ;
 *      - `contactStep`, `contactStepDescription` ;
 *      - `brandingStep`, `brandingStepDescription` ;
 *      - `kindLabel`, `legalEntity`, `individual` ;
 *      - `legalNameLabel`, `legalNamePlaceholder`, `legalNameMinLength` ;
 *      - `tradeNameLabel`, `tradeNamePlaceholder` ;
 *      - `sectorLabel`, `sectorPlaceholder` ;
 *      - `sectorOption*` (secteurs fréquents et activités professionnelles) ;
 *      - `countryLabel` ;
 *      - `regionLabel`, `cityLabel`, `addressLabel` ;
 *      - `websiteLabel`, `contactEmailLabel`, `contactPhoneLabel` ;
 *      - `slugLabel`, `slugRegenerate`, `replaceImage` ;
 *      - `shortDescriptionLabel`, `longDescriptionLabel` ;
 *      - `logoUrlLabel`, `coverUrlLabel` ;
 *      - `loginHeroTextLabel`, `loginBackgroundUrlLabel` ;
 *      - `primaryColorLabel`, `secondaryColorLabel`, `accentColorLabel` ;
 *      - `fontFamilyLabel`, `borderRadiusLabel`, `themeDefaultLabel` ;
 *      - `colorChooseLabel`, `colorTonesLabel`, `colorResetLabel` ;
 *      - `fontPreviewHeading`, `fontPreviewParagraph` ;
 *      - `borderRadiusPreviewTitle`, `borderRadiusPreviewButton` ;
 *      - `borderRadiusNone`, `borderRadiusSmall`, `borderRadiusMedium`,
 *        `borderRadiusLarge`, `borderRadiusFull` ;
 *      - `fiscalYearStartMonthLabel` ;
 *      - `requireDeclarationReviewLabel`,
 *        `requireDeclarationReviewDescription` ;
 *      - `contactValidationHint`, `brandingValidationHint` ;
 *      - `submit` (non utilisé — le CTA « Terminer » de
 *        `<StepForm>` porte le libellé via `common.stepForm.finish`) ;
 *      - `backToOrganizations` ;
 *      - `unsupportedCountry` ;
 *      - `progress.*` — étapes de la soumission et de l’activation de session.
 *
 * ⚠️ **i18n — `common.stepForm.*`** (déjà ajouté pour `StepForm`) :
 *      - `back`, `next`, `finish`, `submitting`, `stepOf`,
 *        `overallLabel`.
 *
 * Dépend de :
 *   - `react` (`useMemo`, `useState`, `FormEvent`)
 *   - `next/navigation` (`useRouter`)
 *   - `next-intl` (`useLocale`, `useTranslations`)
 *   - `@tanstack/react-query` (`useMutation`)
 *   - `framer-motion` (`AnimatePresence`, `motion`)
 *   - `@/components/common/step-form` (`StepForm`, `StepFormStep`)
 *   - `@/components/form/form-transition-status` (`FormTransitionStatus`)
 *   - `./organization-creation-progress` (timeline de traitement)
 *   - `@/components/form/image-input` (`ImageInput`)
 *   - `@/components/form/{email,phone,url}-input`
 *   - `@/components/form/textarea-field` (`TextareaField`)
 *   - `@/components/form/{form-alert,form-field,form-help}`
 *   - `@/components/form/color-selector` (`ColorSelector`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/features/organizations/organizations/api` (`createOrganization`,
 *     upload et suppression des images)
 *   - `@/features/auth/sessions/api` (sélection active de session)
 *   - `@/providers/auth-provider` (synchronisation immédiate du contexte)
 *   - `@/lib/api/errors` (`toApiError`)
 *   - `@/lib/constants/config` (`CEMAC_COUNTRIES`, `DEFAULT_COUNTRY`,
 *     `DEFAULT_CURRENCY`)
 *   - `@/lib/constants/routes` (`dashboardPaths`)
 *   - `@/lib/utils/slug` (`isValidSlug`, `toSlug`)
 *   - `@/lib/utils/country` (`countryCodeToFlagEmoji`)
 *   - `@/components/form/slug-generator-field` (`SlugGeneratorField`)
 *   - `@workspace/contracts` (`CreateOrganizationRequest`)
 *   - `@workspace/ui/components/input` (`Input`)
 *   - `@workspace/ui/components/button` (`Button`)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/dashboard/organizations/new/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 *   - `0003_organizations_access` (organizations, roles)
 *   - `0024_organization_marketplace` (slug, branding, theme)
 *   - `0030_organization_memberships_self_read` (découverte des adhésions)
 */

'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft01Icon, Checkmark, ChevronDownIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { CreateOrganizationRequest, ThemeRequest } from '@workspace/contracts';

import type { UploadedFile } from '@/components/form/file-uploader';
import { StepForm, type StepFormStep } from '@/components/common/step-form';
import {
  OrganizationPortalPreviewDialog,
  OrganizationThemeProposalDialog,
} from '@/features/organizations/components/organization-theme-dialogs';
import { EmailInput } from '@/components/form/email-input';
import { FormTransitionStatus } from '@/components/form/form-transition-status';
import { FormAlert, type FormAlertValue } from '@/components/form/form-alert';
import {
  OrganizationCreationProgress,
  type OrganizationCreationStage,
} from './organization-creation-progress';
import { FormField as SharedFormField, type FormFieldProps } from '@/components/form/form-field';
import { FormHelpDialogText } from '@/components/form/form-help';
import { ColorSelector } from '@/components/form/color-selector';
import { ImageInput } from '@/components/form/image-input';
import { PhoneInput } from '@/components/form/phone-input';
import { SelectField, type SelectOption } from '@/components/form/select-field';
import { SlugGeneratorField } from '@/components/form/slug-generator-field';
import { TextareaField } from '@/components/form/textarea-field';
import { UrlInput } from '@/components/form/url-input';
import { uploadAsset } from '@/features/organizations/api';
import {
  useCreateOrganization,
  useDeleteOrganizationAsset,
  usePublishOrganizationMarketplace,
} from '@/features/organizations/hooks';
import { userSessionsApi } from '@/features/auth/sessions/api';
import { OrganizationCreateVisual } from '@/features/me/organizations/organization-create-visual';
import { OrganizationMarketplaceIntro } from '@/features/organizations/components/organization-marketplace-intro';
import { ORGANIZATION_CREATION_SUCCESS_KEY } from './organization-creation-success';
import { Link } from '@/i18n/navigation';
import { toApiError } from '@/lib/api/errors';
import { CEMAC_COUNTRIES, DEFAULT_COUNTRY, DEFAULT_CURRENCY } from '@/lib/constants/config';
import { dashboardPaths } from '@/lib/constants/routes';
import { countryCodeToFlagEmoji } from '@/lib/utils/country';
import { organizationFontFamilyStack } from '@/lib/utils/organization-theme';
import { newIdempotencyKey, newUuid } from '@/lib/utils/id';
import { isValidSlug, toSlug } from '@/lib/utils/slug';
import { useTaxAuthoritiesByCountry, useTaxCentres } from '@/features/reference/hooks';
import { useAuth } from '@/providers/auth-provider';
import { BooleanSetting } from '@/components/form/boolean-setting';
import { Avatar, AvatarFallback, AvatarImage } from '@workspace/ui/components/avatar';
import { Button } from '@workspace/ui/components/button';
import { Eye, Palette } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@workspace/ui/components/command';
import { Input } from '@workspace/ui/components/input';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/components/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Kind d'organisation — aligné sur `CreateOrganizationRequest['kind']`.
 */
type OrganizationKind = CreateOrganizationRequest['kind'];

/**
 * Code pays CEMAC — union des codes du référentiel `CEMAC_COUNTRIES`.
 */
type CountryCode = (typeof CEMAC_COUNTRIES)[number]['code'];

/**
 * IDs des étapes — figés dans l'ordre de dépendance backend.
 */
const STEP_IDS = [
  'identity',
  'location',
  'fiscal',
  'contact',
  'branding',
  'images',
  'appearance',
  'preferences',
] as const;
const SECTOR_OPTION_KEYS = [
  'sectorOptionAgriculture',
  'sectorOptionCommerce',
  'sectorOptionServices',
  'sectorOptionIndustry',
  'sectorOptionTransport',
  'sectorOptionConstruction',
  'sectorOptionFinance',
  'sectorOptionHealth',
  'sectorOptionEducation',
  'sectorOptionTechnology',
  'sectorOptionForestry',
  'sectorOptionFishing',
  'sectorOptionMining',
  'sectorOptionEnergy',
  'sectorOptionFood',
  'sectorOptionHospitality',
  'sectorOptionRealEstate',
  'sectorOptionProfessionalServices',
  'sectorOptionLegalAccounting',
  'sectorOptionMarketingMedia',
  'sectorOptionTelecommunications',
  'sectorOptionCrafts',
  'sectorOptionAutomotive',
  'sectorOptionPersonalCare',
  'sectorOptionEnvironment',
  'sectorOptionSecurity',
  'sectorOptionImportExport',
  'sectorOptionNonprofit',
  'sectorOptionArtsCulture',
  'sectorOptionSportsLeisure',
  'sectorOptionHouseholdServices',
] as const;
const ONBOARDING_DRAFT_KEY = 'guc:organization-onboarding:draft:v1';
const CREATE_ORGANIZATION_REQUEST_KEY = 'guc:organization-onboarding:create-request:v1';
const ONBOARDING_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
const THEME_FONT_FAMILIES = ['inter', 'manrope', 'geist', 'system-ui'] as const;
const THEME_BORDER_RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
const BORDER_RADIUS_PREVIEW: Record<(typeof THEME_BORDER_RADII)[number], string> = {
  none: '0',
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.75rem',
  full: '9999px',
};

/**
 * Apply la présentation soulignée au formulaire de création sans
 * modifier le comportement par défaut du wrapper partagé.
 */
function FormField(props: Omit<FormFieldProps, 'variant'>) {
  return <SharedFormField {...props} layout="inline" variant="underline" />;
}

function TaxReferenceLogo({ src, fallback }: { src: string | null | undefined; fallback: string }) {
  return (
    <Avatar className="size-9 shrink-0 rounded-full bg-white">
      <AvatarImage src={src ?? undefined} alt="" className="rounded-full object-contain" />
      <AvatarFallback className="rounded-full text-xl" aria-hidden="true">
        {fallback}
      </AvatarFallback>
    </Avatar>
  );
}

async function getCreateOrganizationIdempotencyKey(
  input: CreateOrganizationRequest,
): Promise<string> {
  const serializedInput = JSON.stringify(input);
  const fingerprintBuffer = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(serializedInput),
  );
  const fingerprint = Array.from(new Uint8Array(fingerprintBuffer), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

  const storedValue = window.sessionStorage.getItem(CREATE_ORGANIZATION_REQUEST_KEY);
  if (storedValue) {
    const storedRequest: unknown = JSON.parse(storedValue);
    if (
      typeof storedRequest === 'object' &&
      storedRequest !== null &&
      'fingerprint' in storedRequest &&
      storedRequest.fingerprint === fingerprint &&
      'idempotencyKey' in storedRequest &&
      typeof storedRequest.idempotencyKey === 'string'
    ) {
      return storedRequest.idempotencyKey;
    }
  }

  const idempotencyKey = newIdempotencyKey();
  window.sessionStorage.setItem(
    CREATE_ORGANIZATION_REQUEST_KEY,
    JSON.stringify({ fingerprint, idempotencyKey }),
  );
  return idempotencyKey;
}

/**
 * Construit l'aide contextuelle d'un champ avec un exemple distinct.
 */
function organizationFieldHelp(
  title: string,
  body: string,
  example: string,
  triggerLabel: string,
  exampleLabel: string,
) {
  return (
    <FormHelpDialogText title={title} triggerLabel={triggerLabel} description={body}>
      <div className="border-border bg-muted/40 space-y-1 rounded-md border p-3">
        <p className="text-foreground text-xs font-semibold">{exampleLabel}</p>
        <p className="text-foreground/90">{example}</p>
      </div>
    </FormHelpDialogText>
  );
}

/**
 * Regex de validation côté client.
 *
 * ⚠️ **Dupliqué intentionnellement** — la vraie validation est côté
 *    backend (Zod). Ces regex servent UNIQUEMENT à bloquer les 400
 *    évitables et à calculer `isValid` pour les boutons `Continuer`.
 */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_PATTERN = /^\+[1-9][0-9]{7,14}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Vérifie qu'une chaîne est une URL `https://` valide OU vide.
 *
 * ⚠️ **Refuse `http://`** — le backend `CreateOrganizationSchema` impose
 *    `ORG_HTTPS_URL_REGEX` (https strict). Un `http://` en clair serait
 *    rejeté 400 côté API.
 *
 * ⚠️ **Accepte l'absence de scheme** — `guc.cm` est validé comme
 *    `https://guc.cm` (normalisation appliquée par le flow AVANT
 *    soumission).
 */
function isOptionalHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^http:\/\//i.test(trimmed)) return false;

  try {
    const url = new URL(/^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.protocol === 'https:' && !!url.hostname;
  } catch {
    return false;
  }
}

/**
 * Normalise une URL optionnelle en `https://…` (ou `undefined` si vide).
 *
 * ⚠️ **Utilisé au moment de la soumission** — pas pendant la frappe.
 *    Modifier la valeur en cours de saisie casserait l'UX (curseur
 *    qui saute, sélection effacée).
 */
function normalizeOptionalHttpsUrl(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function isOptionalOrganizationImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;

  try {
    const url = new URL(trimmed);
    const isSupabaseProjectHost = /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname);
    const isOrganizationAssetPath =
      /^\/storage\/v1\/object\/public\/guc-organization-assets\/users\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/organization-assets\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        url.pathname,
      );
    return url.protocol === 'https:' && isSupabaseProjectHost && isOrganizationAssetPath;
  } catch {
    return false;
  }
}

function toValidOrganizationSlug(source: string): string {
  const slug = toSlug(source);
  if (!slug || slug.length >= 3) return slug;
  return slug.length === 1 ? `${slug}-2` : `${slug}2`;
}

/**
 * Normalise un téléphone E.164 — retire espaces, `(`, `)`, `-`.
 *
 * ⚠️ **Garde le `+` initial** — indispensable pour le regex backend
 *    `ORG_PHONE_E164_REGEX` (`/^\+[1-9][0-9]{7,14}$/`).
 */
function normalizePhone(value: string): string {
  return value.replace(/[\s()-]/g, '');
}

/**
 * Récupère une liste publique de subdivisions/villes depuis CountriesNow.
 * La saisie reste libre si le service est indisponible; seules les données
 * géographiques publiques (pays et région) sont envoyées à ce fournisseur.
 */
async function fetchLocationSuggestions(
  endpoint: 'states' | 'cities',
  values: { country: string; state?: string },
  signal: AbortSignal,
): Promise<string[]> {
  const response = await fetch(
    `https://countriesnow.space/api/v0.1/countries/${endpoint === 'states' ? 'states' : 'state/cities'}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        endpoint === 'states'
          ? { country: values.country }
          : { country: values.country, state: values.state },
      ),
      signal,
    },
  );
  if (!response.ok) {
    throw new Error(`Le service de suggestions a répondu HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('data' in payload) ||
    ('error' in payload && payload.error === true)
  ) {
    throw new Error('La réponse du service de suggestions est invalide.');
  }

  const data = payload.data;
  const entries =
    endpoint === 'states' &&
    typeof data === 'object' &&
    data !== null &&
    'states' in data &&
    Array.isArray(data.states)
      ? data.states
      : endpoint === 'cities' && Array.isArray(data)
        ? data
        : [];
  return entries
    .map((entry) =>
      typeof entry === 'string'
        ? entry
        : typeof entry === 'object' &&
            entry !== null &&
            'name' in entry &&
            typeof entry.name === 'string'
          ? entry.name
          : '',
    )
    .filter((entry): entry is string => entry.length > 0);
}

interface OrganizationOnboardingDraft {
  version: 1;
  savedAt: number;
  currentStepId: (typeof STEP_IDS)[number];
  completedStepIds: string[];
  validatedStepIds?: string[];
  kind: OrganizationKind;
  legalName: string;
  tradeName: string;
  sector: string[] | string;
  countryCode: CountryCode;
  taxAuthorityId?: string;
  taxCentreId?: string;
  slug: string;
  region: string;
  city: string;
  address: string;
  websiteUrl: string;
  contactEmail: string;
  contactPhone: string;
  shortDescription: string;
  longDescription: string;
  logoImage: UploadedFile | null;
  coverImage: UploadedFile | null;
  loginHeroText: string;
  loginBackgroundImage: UploadedFile | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: ThemeRequest['fontFamily'] | '';
  borderRadius: ThemeRequest['borderRadius'] | '';
  fiscalYearStartMonth: number;
  requireDeclarationReview: boolean;
  marketplaceEnabled?: boolean;
}

interface LocationSuggestionsResult {
  key: string;
  values: string[];
  status: 'ready' | 'unavailable';
}

type OrganizationDraftImageField = 'logoImage' | 'coverImage' | 'loginBackgroundImage';

function isUploadedFileDraft(value: unknown): value is UploadedFile {
  if (typeof value !== 'object' || value === null) return false;
  const file = value as Record<string, unknown>;
  return (
    typeof file.id === 'string' &&
    typeof file.name === 'string' &&
    typeof file.size === 'number' &&
    typeof file.mimeType === 'string' &&
    typeof file.url === 'string'
  );
}

function isThemeFontFamily(value: unknown): value is NonNullable<ThemeRequest['fontFamily']> {
  return THEME_FONT_FAMILIES.some((fontFamily) => fontFamily === value);
}

function isThemeBorderRadius(value: unknown): value is NonNullable<ThemeRequest['borderRadius']> {
  return THEME_BORDER_RADII.some((borderRadius) => borderRadius === value);
}

function parseLegacySectorSelection(value: string, options: SelectOption[]): string[] {
  const optionsByLabelLength = [...options].sort(
    (left, right) => right.label.length - left.label.length,
  );
  const selected: string[] = [];
  let unparsed = value.trim();

  while (unparsed) {
    const option = optionsByLabelLength.find(
      ({ label }) => unparsed === label || unparsed.startsWith(`${label}, `),
    );
    if (option) {
      selected.push(option.value);
      unparsed =
        unparsed.length === option.label.length ? '' : unparsed.slice(option.label.length + 2);
      continue;
    }

    const separatorIndex = unparsed.indexOf(', ');
    selected.push(separatorIndex === -1 ? unparsed : unparsed.slice(0, separatorIndex));
    unparsed = separatorIndex === -1 ? '' : unparsed.slice(separatorIndex + 2);
  }

  return selected;
}

function isOrganizationOnboardingDraft(value: unknown): value is OrganizationOnboardingDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as Record<string, unknown>;
  const stringFields = [
    'legalName',
    'tradeName',
    'slug',
    'region',
    'city',
    'address',
    'websiteUrl',
    'contactEmail',
    'contactPhone',
    'shortDescription',
    'longDescription',
    'loginHeroText',
    'primaryColor',
    'secondaryColor',
    'accentColor',
  ];
  return (
    draft.version === 1 &&
    typeof draft.savedAt === 'number' &&
    Number.isFinite(draft.savedAt) &&
    typeof draft.currentStepId === 'string' &&
    STEP_IDS.some((step) => step === draft.currentStepId) &&
    Array.isArray(draft.completedStepIds) &&
    draft.completedStepIds.every((step) => STEP_IDS.some((validStep) => validStep === step)) &&
    (draft.validatedStepIds === undefined ||
      (Array.isArray(draft.validatedStepIds) &&
        draft.validatedStepIds.every((step) =>
          STEP_IDS.some((validStep) => validStep === step),
        ))) &&
    (draft.kind === 'individual' || draft.kind === 'legal_entity') &&
    (typeof draft.sector === 'string' ||
      (Array.isArray(draft.sector) &&
        draft.sector.every((sector) => typeof sector === 'string'))) &&
    CEMAC_COUNTRIES.some((country) => country.code === draft.countryCode) &&
    stringFields.every((field) => typeof draft[field] === 'string') &&
    (draft.logoImage === null || isUploadedFileDraft(draft.logoImage)) &&
    (draft.coverImage === null || isUploadedFileDraft(draft.coverImage)) &&
    (draft.loginBackgroundImage === null || isUploadedFileDraft(draft.loginBackgroundImage)) &&
    (draft.fontFamily === '' || isThemeFontFamily(draft.fontFamily)) &&
    (draft.borderRadius === '' || isThemeBorderRadius(draft.borderRadius)) &&
    (draft.taxAuthorityId === undefined || typeof draft.taxAuthorityId === 'string') &&
    (draft.taxCentreId === undefined || typeof draft.taxCentreId === 'string') &&
    typeof draft.fiscalYearStartMonth === 'number' &&
    typeof draft.requireDeclarationReview === 'boolean' &&
    (draft.marketplaceEnabled === undefined || typeof draft.marketplaceEnabled === 'boolean')
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow de création d'organisation — wizard 7 étapes et upload d’images.
 *
 * @example Page `/dashboard/organizations/new`
 *   ```tsx
 *   // app/[locale]/(app)/dashboard/organizations/new/page.tsx
 *   export default function NewOrganizationPage() {
 *     return <CreateOrganizationFlow />;
 *   }
 *   ```
 */
export function CreateOrganizationFlow() {
  const t = useTranslations('organizations.onboarding');
  const borderRadiusOptions = [
    { value: 'none', label: t('borderRadiusNone') },
    { value: 'sm', label: t('borderRadiusSmall') },
    { value: 'md', label: t('borderRadiusMedium') },
    { value: 'lg', label: t('borderRadiusLarge') },
    { value: 'full', label: t('borderRadiusFull') },
  ] as const;
  const locale = useLocale();
  const intlLocale = locale === 'sg' ? 'en' : locale;
  const countryNames = useMemo(
    () => new Intl.DisplayNames([intlLocale], { type: 'region' }),
    [intlLocale],
  );
  const router = useRouter();
  const { user, session, setSession } = useAuth();

  // ── Navigation wizard ─────────────────────────────────────────────
  const [currentStepId, setCurrentStepId] = useState<(typeof STEP_IDS)[number]>('identity');
  const [completedStepIds, setCompletedStepIds] = useState<ReadonlySet<string>>(() => new Set());
  const [validatedStepIds, setValidatedStepIds] = useState<ReadonlySet<string>>(() => new Set());
  const showValidationErrors = validatedStepIds.has(currentStepId);
  const validationError = (condition: boolean, message: string) =>
    showValidationErrors && condition ? message : undefined;

  // ── Étape 1 — Identité ────────────────────────────────────────────
  const [kind, setKind] = useState<OrganizationKind>('legal_entity');
  const [legalName, setLegalName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [sector, setSector] = useState<string[]>([]);
  const [countryCode, setCountryCode] = useState<CountryCode>(DEFAULT_COUNTRY);
  const [slug, setSlug] = useState('');
  const [marketplaceEnabled, setMarketplaceEnabled] = useState(true);
  const [taxAuthorityId, setTaxAuthorityId] = useState('');
  const [taxCentreId, setTaxCentreId] = useState('');
  const [taxCentreSelectOpen, setTaxCentreSelectOpen] = useState(false);
  const selectedCountry = CEMAC_COUNTRIES.find((country) => country.code === countryCode);
  const taxAuthoritiesQuery = useTaxAuthoritiesByCountry(countryCode, {
    enabled: Boolean(countryCode),
  });
  const taxAuthorities = useMemo(() => taxAuthoritiesQuery.data ?? [], [taxAuthoritiesQuery.data]);
  const selectedTaxAuthority = taxAuthorities.find(({ id }) => id === taxAuthorityId);
  const taxCentresQuery = useTaxCentres(
    { authorityId: taxAuthorityId || undefined, isActive: 'true' },
    { enabled: Boolean(taxAuthorityId) },
  );
  const activeTaxCentres = (taxCentresQuery.data?.items ?? []).filter(({ isActive }) => isActive);
  const selectedTaxCentre = activeTaxCentres.find(({ id }) => id === taxCentreId);

  // ── Localisation et coordonnées ───────────────────────────────────
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [contactEmail, setContactEmail] = useState(() => user?.email ?? '');
  const [contactPhone, setContactPhone] = useState(() => user?.phoneE164 ?? '');
  const [regionSuggestionsResult, setRegionSuggestionsResult] =
    useState<LocationSuggestionsResult | null>(null);
  const [citySuggestionsResult, setCitySuggestionsResult] =
    useState<LocationSuggestionsResult | null>(null);
  const regionSuggestionsKey = selectedCountry?.nameEn ?? '';
  const citySuggestionsKey = `${countryCode}:${region.trim()}`;
  const currentRegionSuggestions =
    regionSuggestionsResult?.key === regionSuggestionsKey ? regionSuggestionsResult : null;
  const currentCitySuggestions =
    citySuggestionsResult?.key === citySuggestionsKey ? citySuggestionsResult : null;
  const regionSuggestions = currentRegionSuggestions?.values ?? [];
  const citySuggestions = currentCitySuggestions?.values ?? [];
  const regionSuggestionsStatus = !selectedCountry
    ? 'idle'
    : (currentRegionSuggestions?.status ?? 'loading');
  const citySuggestionsStatus =
    !selectedCountry || !region.trim() ? 'idle' : (currentCitySuggestions?.status ?? 'loading');

  // ── Vitrine, images, apparence et préférences ─────────────────────
  const [shortDescription, setShortDescription] = useState('');
  const [longDescription, setLongDescription] = useState('');
  const [logoImage, setLogoImage] = useState<UploadedFile | null>(null);
  const [coverImage, setCoverImage] = useState<UploadedFile | null>(null);
  const [loginHeroText, setLoginHeroText] = useState('');
  const [loginBackgroundImage, setLoginBackgroundImage] = useState<UploadedFile | null>(null);
  const [imageUploads, setImageUploads] = useState({
    logo: false,
    cover: false,
    loginBackground: false,
  });
  const [imageErrors, setImageErrors] = useState({
    logo: '',
    cover: '',
    loginBackground: '',
  });
  const logoUrl = logoImage?.url ?? '';
  const coverUrl = coverImage?.url ?? '';
  const loginBackgroundUrl = loginBackgroundImage?.url ?? '';
  const imageUploadInProgress = Object.values(imageUploads).some(Boolean);
  const [primaryColor, setPrimaryColor] = useState('');
  const [secondaryColor, setSecondaryColor] = useState('');
  const [accentColor, setAccentColor] = useState('');
  const [fontFamily, setFontFamily] = useState<ThemeRequest['fontFamily'] | ''>('');
  const [borderRadius, setBorderRadius] = useState<ThemeRequest['borderRadius'] | ''>('');
  const [themeProposalOpen, setThemeProposalOpen] = useState(false);
  const [portalPreviewOpen, setPortalPreviewOpen] = useState(false);
  const previewTheme = useMemo<ThemeRequest | null>(() => {
    if (
      !primaryColor.trim() &&
      !secondaryColor.trim() &&
      !accentColor.trim() &&
      !fontFamily &&
      !borderRadius
    ) {
      return null;
    }

    return {
      ...(primaryColor.trim() ? { primaryColor: primaryColor.trim() } : {}),
      ...(secondaryColor.trim() ? { secondaryColor: secondaryColor.trim() } : {}),
      ...(accentColor.trim() ? { accentColor: accentColor.trim() } : {}),
      ...(fontFamily ? { fontFamily } : {}),
      ...(borderRadius ? { borderRadius } : {}),
    };
  }, [accentColor, borderRadius, fontFamily, primaryColor, secondaryColor]);
  const [fiscalYearStartMonth, setFiscalYearStartMonth] = useState(1);
  const [requireDeclarationReview, setRequireDeclarationReview] = useState(false);

  // ── Erreur globale (bannière) ─────────────────────────────────────
  const [error, setError] = useState<FormAlertValue>(null);
  const [draftReady, setDraftReady] = useState(false);
  const draftRef = useRef<OrganizationOnboardingDraft | null>(null);
  const submissionPreparingRef = useRef(false);
  const submittedMarketplaceRef = useRef({ enabled: true, slug: '' });
  const [isPreparingSubmission, setIsPreparingSubmission] = useState(false);
  const [submissionProgress, setSubmissionProgress] = useState<OrganizationCreationStage | null>(
    null,
  );
  const [isProgressExiting, setIsProgressExiting] = useState(false);
  const imageInputLabels = {
    upload: t('uploadImage'),
    remove: t('removeImage'),
    replace: t('replaceImage'),
    retry: t('retryUpload'),
    cancel: t('cancelUpload'),
  };
  const publishMarketplace = usePublishOrganizationMarketplace();
  const deleteOrganizationAsset = useDeleteOrganizationAsset();
  const createOrganization = useCreateOrganization({
    onSuccess: async ({ organization }) => {
      let marketplacePublicationFailed = false;

      try {
        window.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
      } catch (cause) {
        console.error('Unable to clear the submitted organization onboarding draft.', cause);
      }
      try {
        window.sessionStorage.removeItem(CREATE_ORGANIZATION_REQUEST_KEY);
      } catch (cause) {
        console.error('Unable to clear the completed organization request key.', cause);
      }

      const closeProgressBeforeNavigation = async () => {
        setSubmissionProgress('complete');
        await new Promise<void>((resolve) => window.setTimeout(resolve, 360));
        setIsProgressExiting(true);
        await new Promise<void>((resolve) => window.setTimeout(resolve, 240));
      };

      if (!user) {
        console.error('Organization creation succeeded without an authenticated user in context.');
        await closeProgressBeforeNavigation();
        router.replace(dashboardPaths.home);
        router.refresh();
        return;
      }

      const receipt = newUuid();
      try {
        window.sessionStorage.setItem(
          ORGANIZATION_CREATION_SUCCESS_KEY,
          JSON.stringify({
            organizationId: organization.id,
            userId: user.id,
            receipt,
            createdAt: Date.now(),
          }),
        );
      } catch (cause) {
        console.error('Unable to save the one-time organization creation receipt.', cause);
        await closeProgressBeforeNavigation();
        router.replace(dashboardPaths.home);
        router.refresh();
        return;
      }

      setSubmissionProgress('session');
      let selectionFailed = false;
      try {
        const updatedSession = await userSessionsApi.setCurrentOrganization({
          organizationId: organization.id,
        });
        if (session) {
          setSession({
            ...session,
            currentOrganizationId: updatedSession.organizationId,
          });
        }
      } catch (cause) {
        console.error('Organization created, but the current session could not select it.', cause);
        selectionFailed = true;
      }

      if (submittedMarketplaceRef.current.enabled) {
        if (selectionFailed) {
          marketplacePublicationFailed = true;
        } else {
          setSubmissionProgress('marketplace');
          try {
            await publishMarketplace.mutateAsync({
              id: organization.id,
              body: { slug: submittedMarketplaceRef.current.slug },
            });
          } catch (cause) {
            console.error(
              'Organization creation succeeded, but Marketplace publication could not be confirmed.',
              cause,
            );
            marketplacePublicationFailed = true;
          }
        }
      }

      const successParams = new URLSearchParams({
        success: '1',
        organizationId: organization.id,
        receipt,
      });
      if (selectionFailed) successParams.set('selectionFailed', '1');
      if (marketplacePublicationFailed) successParams.set('publicationFailed', '1');
      await closeProgressBeforeNavigation();
      router.replace(`${dashboardPaths.newOrganization}?${successParams.toString()}`);
      router.refresh();
    },
    onError: (cause) => {
      setIsProgressExiting(false);
      setSubmissionProgress(null);
      setError(toApiError(cause));
    },
  });

  const sectorOptions = useMemo(
    () => SECTOR_OPTION_KEYS.map((key) => ({ value: key, label: t(key) })),
    [t],
  );

  const persistDraftImage = async (
    field: OrganizationDraftImageField,
    file: UploadedFile | null,
  ) => {
    const currentDraft = draftRef.current;
    if (!draftReady || !currentDraft) {
      throw new Error('Le brouillon doit être chargé avant de remplacer une image.');
    }

    const nextDraft: OrganizationOnboardingDraft = {
      ...currentDraft,
      savedAt: Date.now(),
      [field]: file,
    };
    window.sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(nextDraft));
    draftRef.current = nextDraft;

    if (field === 'logoImage') setLogoImage(file);
    if (field === 'coverImage') setCoverImage(file);
    if (field === 'loginBackgroundImage') setLoginBackgroundImage(file);
  };

  /* eslint-disable react-hooks/set-state-in-effect -- Restore browser storage after mount to avoid a hydration mismatch. */
  useEffect(() => {
    try {
      const rawDraft = window.sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (!rawDraft) return;

      const draftValue: unknown = JSON.parse(rawDraft);
      if (
        !isOrganizationOnboardingDraft(draftValue) ||
        Date.now() - draftValue.savedAt > ONBOARDING_DRAFT_TTL_MS
      ) {
        window.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
        return;
      }

      setCurrentStepId(draftValue.currentStepId);
      setCompletedStepIds(new Set(draftValue.completedStepIds));
      setValidatedStepIds(new Set(draftValue.validatedStepIds ?? []));
      draftRef.current = draftValue;
      setKind(draftValue.kind);
      setLegalName(draftValue.legalName);
      setTradeName(draftValue.tradeName);
      setSector(
        Array.isArray(draftValue.sector)
          ? draftValue.sector
          : parseLegacySectorSelection(draftValue.sector, sectorOptions),
      );
      setCountryCode(draftValue.countryCode);
      setTaxAuthorityId(draftValue.taxAuthorityId ?? '');
      setTaxCentreId(draftValue.taxCentreId ?? '');
      setSlug(draftValue.slug);
      setMarketplaceEnabled(draftValue.marketplaceEnabled ?? true);
      setRegion(draftValue.region);
      setCity(draftValue.city);
      setAddress(draftValue.address);
      setWebsiteUrl(draftValue.websiteUrl);
      setContactEmail(draftValue.contactEmail || user?.email || '');
      setContactPhone(draftValue.contactPhone || user?.phoneE164 || '');
      setShortDescription(draftValue.shortDescription);
      setLongDescription(draftValue.longDescription);
      setLogoImage(draftValue.logoImage);
      setCoverImage(draftValue.coverImage);
      setLoginHeroText(draftValue.loginHeroText);
      setLoginBackgroundImage(draftValue.loginBackgroundImage);
      setPrimaryColor(draftValue.primaryColor);
      setSecondaryColor(draftValue.secondaryColor);
      setAccentColor(draftValue.accentColor);
      setFontFamily(draftValue.fontFamily);
      setBorderRadius(draftValue.borderRadius);
      setFiscalYearStartMonth(draftValue.fiscalYearStartMonth);
      setRequireDeclarationReview(draftValue.requireDeclarationReview);
    } catch (cause) {
      console.error('Unable to restore the organization onboarding draft.', cause);
      setError(t('draftStorageError'));
    } finally {
      setDraftReady(true);
    }
  }, [sectorOptions, t, user?.email, user?.phoneE164]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!draftReady || createOrganization.isPending || createOrganization.isSuccess) return;

    const draft: OrganizationOnboardingDraft = {
      version: 1,
      savedAt: Date.now(),
      currentStepId,
      completedStepIds: [...completedStepIds],
      validatedStepIds: [...validatedStepIds],
      kind,
      legalName,
      tradeName,
      sector,
      countryCode,
      taxAuthorityId,
      taxCentreId,
      slug,
      region,
      city,
      address,
      websiteUrl,
      contactEmail,
      contactPhone,
      shortDescription,
      longDescription,
      logoImage,
      coverImage,
      loginHeroText,
      loginBackgroundImage,
      primaryColor,
      secondaryColor,
      accentColor,
      fontFamily,
      borderRadius,
      fiscalYearStartMonth,
      requireDeclarationReview,
      marketplaceEnabled,
    };
    draftRef.current = draft;

    try {
      window.sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
    } catch (cause) {
      console.error('Unable to save the organization onboarding draft.', cause);
      // This storage effect must expose persistence failures in the form.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(t('draftStorageError'));
    }
  }, [
    draftReady,
    createOrganization.isPending,
    createOrganization.isSuccess,
    currentStepId,
    completedStepIds,
    validatedStepIds,
    kind,
    legalName,
    tradeName,
    sector,
    countryCode,
    taxAuthorityId,
    taxCentreId,
    slug,
    region,
    city,
    address,
    websiteUrl,
    contactEmail,
    contactPhone,
    shortDescription,
    longDescription,
    logoImage,
    coverImage,
    loginHeroText,
    loginBackgroundImage,
    primaryColor,
    secondaryColor,
    accentColor,
    fontFamily,
    borderRadius,
    fiscalYearStartMonth,
    requireDeclarationReview,
    marketplaceEnabled,
    t,
  ]);

  useEffect(() => {
    if (!selectedCountry) return;
    const controller = new AbortController();
    const key = selectedCountry.nameEn;

    void fetchLocationSuggestions('states', { country: key }, controller.signal)
      .then((values) => {
        if (!controller.signal.aborted) {
          setRegionSuggestionsResult({ key, values, status: 'ready' });
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Unable to load administrative-region suggestions.', cause);
        setRegionSuggestionsResult({ key, values: [], status: 'unavailable' });
      });

    return () => controller.abort();
  }, [selectedCountry]);

  useEffect(() => {
    if (!selectedCountry || !region.trim()) {
      return;
    }

    const controller = new AbortController();
    const key = `${countryCode}:${region.trim()}`;
    const timeout = window.setTimeout(() => {
      void fetchLocationSuggestions(
        'cities',
        { country: selectedCountry.nameEn, state: region.trim() },
        controller.signal,
      )
        .then((values) => {
          if (!controller.signal.aborted) {
            setCitySuggestionsResult({ key, values, status: 'ready' });
          }
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          console.error('Unable to load city suggestions.', cause);
          setCitySuggestionsResult({ key, values: [], status: 'unavailable' });
        });
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [countryCode, region, selectedCountry]);

  // ══════════════════════════════════════════════════════════════════════════
  // VALIDATION PAR ÉTAPE
  // ══════════════════════════════════════════════════════════════════════════

  const identityIsValid = legalName.trim().length >= 2 && sector.length <= 4;

  const locationIsValid = region.length <= 120 && city.length <= 120 && address.length <= 500;

  const contactIsValid =
    (!contactEmail.trim() || EMAIL_PATTERN.test(contactEmail.trim())) &&
    (!contactPhone.trim() || PHONE_PATTERN.test(normalizePhone(contactPhone))) &&
    isOptionalHttpsUrl(websiteUrl);

  const publicProfileIsValid =
    (!marketplaceEnabled || isValidSlug(slug)) &&
    shortDescription.length <= 200 &&
    longDescription.length <= 20_000;

  const imagesAreValid =
    isOptionalOrganizationImageUrl(logoUrl) &&
    isOptionalOrganizationImageUrl(coverUrl) &&
    isOptionalOrganizationImageUrl(loginBackgroundUrl) &&
    !imageUploadInProgress;

  const appearanceIsValid =
    loginHeroText.length <= 300 &&
    [primaryColor, secondaryColor, accentColor].every(
      (color) => !color.trim() || COLOR_PATTERN.test(color.trim()),
    );

  const preferencesAreValid =
    Number.isInteger(fiscalYearStartMonth) &&
    fiscalYearStartMonth >= 1 &&
    fiscalYearStartMonth <= 12;
  const fiscalIsValid =
    (!taxAuthorityId || Boolean(selectedTaxAuthority)) &&
    (!taxCentreId || Boolean(selectedTaxCentre));

  // ══════════════════════════════════════════════════════════════════════════
  // MUTATION — createOrganization
  // ══════════════════════════════════════════════════════════════════════════

  // ══════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Génère `slug` à partir du nom commercial, ou du nom légal si
   * aucun nom commercial n'est renseigné.
   */
  const deriveSlug = (nextLegal: string, nextTrade: string) => {
    setSlug(toValidOrganizationSlug(nextTrade.trim() || nextLegal.trim()));
  };

  /**
   * Change d'étape — marque l'étape courante comme complétée si on
   * avance ET que `isValid` était déjà `true`.
   */
  const handleStepChange = (stepId: string) => {
    const nextStepId = STEP_IDS.find((id) => id === stepId);
    if (!nextStepId) return;

    const currentIndex = STEP_IDS.indexOf(currentStepId);
    const nextIndex = STEP_IDS.indexOf(nextStepId);

    if (nextIndex > currentIndex) {
      setCompletedStepIds((current) => new Set([...current, currentStepId]));
    }
    setCurrentStepId(nextStepId);
  };

  const handleValidationAttempt = (stepId: string) => {
    setValidatedStepIds((current) => new Set([...current, stepId]));
  };

  /**
   * Soumission finale — déclenchée par le CTA « Terminer » de la
   * dernière étape de `<StepForm>` (ou par `<form onSubmit>` si le
   * clavier Enter est utilisé).
   */
  const handleSubmit = () => {
    if (
      createOrganization.isPending ||
      submissionPreparingRef.current ||
      imageUploadInProgress ||
      !identityIsValid ||
      !locationIsValid ||
      !fiscalIsValid ||
      !contactIsValid ||
      !publicProfileIsValid ||
      !imagesAreValid ||
      !appearanceIsValid ||
      !preferencesAreValid
    ) {
      return;
    }
    setError(null);

    const country = CEMAC_COUNTRIES.find((item) => item.code === countryCode);
    if (!country) {
      setError(t('unsupportedCountry'));
      return;
    }

    const input: CreateOrganizationRequest = {
      kind,
      legalName: legalName.trim(),
      countryCode,
      baseCurrency: country.defaultCurrency ?? DEFAULT_CURRENCY,
      createDefaultFiscalYear: true,
      fiscalYearStartMonth,
      requireDeclarationReview,
      ...(taxAuthorityId ? { taxAuthorityId } : {}),
      ...(taxCentreId ? { taxCentreId } : {}),
      ...(marketplaceEnabled ? { slug } : {}),
      ...(tradeName.trim() ? { tradeName: tradeName.trim() } : {}),
      ...(sector.length
        ? {
            sector: sector
              .map(
                (value) => sectorOptions.find((option) => option.value === value)?.label ?? value,
              )
              .join(', '),
          }
        : {}),
      ...(region.trim() ? { region: region.trim() } : {}),
      ...(city.trim() ? { city: city.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(normalizeOptionalHttpsUrl(websiteUrl)
        ? { websiteUrl: normalizeOptionalHttpsUrl(websiteUrl) }
        : {}),
      ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
      ...(contactPhone.trim() ? { contactPhone: normalizePhone(contactPhone) } : {}),
      ...(shortDescription.trim() ? { shortDescription: shortDescription.trim() } : {}),
      ...(longDescription.trim() ? { longDescription: longDescription.trim() } : {}),
      ...(logoImage ? { logoUrl: logoImage.url } : {}),
      ...(coverImage ? { coverUrl: coverImage.url } : {}),
      ...(loginHeroText.trim() ? { loginHeroText: loginHeroText.trim() } : {}),
      ...(loginBackgroundImage ? { loginBackgroundUrl: loginBackgroundImage.url } : {}),
      ...([primaryColor, secondaryColor, accentColor].some((color) => color.trim()) ||
      fontFamily ||
      borderRadius
        ? {
            theme: {
              ...(primaryColor.trim() ? { primaryColor: primaryColor.trim() } : {}),
              ...(secondaryColor.trim() ? { secondaryColor: secondaryColor.trim() } : {}),
              ...(accentColor.trim() ? { accentColor: accentColor.trim() } : {}),
              ...(fontFamily ? { fontFamily } : {}),
              ...(borderRadius ? { borderRadius } : {}),
            },
          }
        : {}),
    };

    submissionPreparingRef.current = true;
    setIsPreparingSubmission(true);
    setIsProgressExiting(false);
    setSubmissionProgress('preparing');
    void getCreateOrganizationIdempotencyKey(input)
      .then((idempotencyKey) => {
        setSubmissionProgress('creating');
        submittedMarketplaceRef.current = {
          enabled: marketplaceEnabled,
          slug,
        };
        createOrganization.mutate({
          body: input,
          idempotencyKey,
        });
      })
      .catch((cause: unknown) => {
        console.error('Unable to prepare the organization creation request.', cause);
        setIsProgressExiting(false);
        setSubmissionProgress(null);
        setError(toApiError(cause));
      })
      .finally(() => {
        submissionPreparingRef.current = false;
        setIsPreparingSubmission(false);
      });
  };

  /**
   * `<form onSubmit>` — gère uniquement la soumission sur la dernière
   * étape (Enter clavier). `<StepForm>` gère déjà le clic sur
   * « Terminer ».
   */
  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (currentStepId === 'preferences') {
      handleValidationAttempt(currentStepId);
      handleSubmit();
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITION DES ÉTAPES
  // ══════════════════════════════════════════════════════════════════════════

  const steps: StepFormStep[] = [
    // ────────────────────────────────────────────────────────────────
    // ÉTAPE 1 — IDENTITÉ
    // ────────────────────────────────────────────────────────────────
    {
      id: 'identity',
      title: t('identityStep'),
      description: t('identityStepDescription'),
      isValid: identityIsValid,
      content: (
        <div className="space-y-5">
          {/* Kind */}
          <FormField
            id="organization-kind"
            label={t('kindLabel')}
            description={t('kindHint')}
            help={organizationFieldHelp(
              t('kindLabel'),
              t('kindHelp'),
              t('kindExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            required
          >
            <Select
              value={kind}
              onValueChange={(value) => {
                if (value === 'legal_entity' || value === 'individual') setKind(value);
              }}
              disabled={createOrganization.isPending}
              required
            >
              <SelectTrigger id="organization-kind" className="h-12 w-full text-base">
                <SelectValue>
                  {kind === 'individual' ? t('individual') : t('legalEntity')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="legal_entity">{t('legalEntity')}</SelectItem>
                <SelectItem value="individual">{t('individual')}</SelectItem>
              </SelectContent>
            </Select>
          </FormField>

          {/* Legal name */}
          <FormField
            id="organization-legal-name"
            label={t('legalNameLabel')}
            description={t('legalNameHint')}
            help={organizationFieldHelp(
              t('legalNameLabel'),
              t('legalNameHelp'),
              t('legalNameExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(legalName.trim().length < 2, t('legalNameMinLength'))}
            required
          >
            <Input
              id="organization-legal-name"
              className="h-12"
              value={legalName}
              onChange={(event) => {
                const next = event.target.value;
                setLegalName(next);
                deriveSlug(next, tradeName);
              }}
              placeholder={t('legalNamePlaceholder')}
              autoComplete="organization"
              minLength={2}
              maxLength={250}
              disabled={createOrganization.isPending}
              required
            />
          </FormField>

          {/* Trade name */}
          <FormField
            id="organization-trade-name"
            label={t('tradeNameLabel')}
            description={t('tradeNameHint')}
            help={organizationFieldHelp(
              t('tradeNameLabel'),
              t('tradeNameHelp'),
              t('tradeNameExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(tradeName.trim().length > 250, t('tradeNameValidationHint'))}
          >
            <Input
              id="organization-trade-name"
              className="h-12"
              value={tradeName}
              onChange={(event) => {
                const next = event.target.value;
                setTradeName(next);
                deriveSlug(legalName, next);
              }}
              placeholder={t('tradeNamePlaceholder')}
              maxLength={250}
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Sector */}
          <FormField
            id="organization-sector"
            label={t('sectorLabel')}
            description={t('sectorHint')}
            help={organizationFieldHelp(
              t('sectorLabel'),
              t('sectorHelp'),
              t('sectorExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(sector.length > 4, t('sectorValidationHint'))}
          >
            <SelectField
              id="organization-sector"
              value={sector}
              onChange={setSector}
              options={sectorOptions}
              allowCustomValues
              maxSelected={4}
              selectionLimitMessage={t('sectorValidationHint')}
              searchPlaceholder={t('sectorSearchPlaceholder')}
              emptyMessage={t('sectorSearchEmpty')}
              addCustomValueLabel={(value) => t('sectorAddCustom', { value })}
              removeValueLabel={(value) => t('sectorRemoveValue', { value })}
              selectedValuesLabel={(count) => t('sectorSelectedCount', { count })}
              selectedListLabel={t('sectorSelectedList')}
              placeholder={t('sectorPlaceholder')}
              disabled={createOrganization.isPending}
            />
            <p className="text-muted-foreground mt-1 text-sm tabular-nums" aria-live="polite">
              {t('sectorSelectionCount', { count: sector.length })}
            </p>
          </FormField>
        </div>
      ),
    },

    {
      id: 'location',
      title: t('locationStep'),
      description: t('locationStepDescription'),
      isValid: locationIsValid,
      content: (
        <div className="space-y-5">
          {/* Country */}
          <FormField
            id="organization-country"
            label={t('countryLabel')}
            description={t('countryHint')}
            help={organizationFieldHelp(
              t('countryLabel'),
              t('countryHelp'),
              t('countryExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            required
          >
            <Select
              value={countryCode}
              onValueChange={(value) => {
                const selected = CEMAC_COUNTRIES.find((item) => item.code === value);
                if (selected) {
                  setCountryCode(selected.code);
                  setTaxAuthorityId('');
                  setTaxCentreId('');
                  setRegion('');
                  setCity('');
                }
              }}
              disabled={createOrganization.isPending}
              required
            >
              <SelectTrigger id="organization-country" className="h-12 w-full text-base">
                <SelectValue>
                  {selectedCountry && (
                    <>
                      <span className="text-base leading-none" aria-hidden>
                        {countryCodeToFlagEmoji(selectedCountry.code)}
                      </span>
                      <span>{countryNames.of(selectedCountry.code) ?? selectedCountry.nameEn}</span>
                    </>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {CEMAC_COUNTRIES.map((country) => (
                  <SelectItem key={country.code} value={country.code}>
                    <span className="text-base leading-none" aria-hidden>
                      {countryCodeToFlagEmoji(country.code)}
                    </span>
                    <span>{countryNames.of(country.code) ?? country.nameEn}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          {/* Region */}
          <FormField
            id="organization-region"
            label={t('regionLabel')}
            description={t('regionHint')}
            help={organizationFieldHelp(
              t('regionLabel'),
              t('regionHelp'),
              t('regionExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
          >
            <div className="space-y-1">
              <Input
                id="organization-region"
                list="organization-region-suggestions"
                className="h-12"
                value={region}
                onChange={(event) => {
                  setRegion(event.target.value);
                  setCity('');
                }}
                placeholder={t('regionPlaceholder')}
                maxLength={120}
                disabled={createOrganization.isPending}
              />
              <datalist id="organization-region-suggestions">
                {regionSuggestions.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
              {regionSuggestionsStatus === 'loading' && (
                <p className="text-muted-foreground text-sm">{t('locationSuggestionsLoading')}</p>
              )}
              {regionSuggestionsStatus === 'unavailable' && (
                <p className="text-muted-foreground text-sm">
                  {t('locationSuggestionsUnavailable')}
                </p>
              )}
            </div>
          </FormField>

          {/* City */}
          <FormField
            id="organization-city"
            label={t('cityLabel')}
            description={t('cityHint')}
            help={organizationFieldHelp(
              t('cityLabel'),
              t('cityHelp'),
              t('cityExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
          >
            <div className="space-y-1">
              <Input
                id="organization-city"
                list="organization-city-suggestions"
                className="h-12"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder={t('cityPlaceholder')}
                maxLength={120}
                disabled={createOrganization.isPending}
              />
              <datalist id="organization-city-suggestions">
                {citySuggestions.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
              {citySuggestionsStatus === 'loading' && (
                <p className="text-muted-foreground text-sm">{t('locationSuggestionsLoading')}</p>
              )}
              {citySuggestionsStatus === 'unavailable' && (
                <p className="text-muted-foreground text-sm">
                  {t('locationSuggestionsUnavailable')}
                </p>
              )}
            </div>
          </FormField>

          {/* Address */}
          <FormField
            id="organization-address"
            label={t('addressLabel')}
            description={t('addressHint')}
            help={organizationFieldHelp(
              t('addressLabel'),
              t('addressHelp'),
              t('addressExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
          >
            <Input
              id="organization-address"
              className="h-12"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder={t('addressPlaceholder')}
              maxLength={500}
              autoComplete="street-address"
              disabled={createOrganization.isPending}
            />
          </FormField>
        </div>
      ),
    },

    // ────────────────────────────────────────────────────────────────
    // ÉTAPE 3 — COORDONNÉES
    // ────────────────────────────────────────────────────────────────
    {
      id: 'fiscal',
      title: t('fiscalStep'),
      description: t('fiscalStepDescription'),
      isValid: fiscalIsValid,
      content: (
        <div className="space-y-5">
          <FormField
            id="organization-tax-authority"
            label={t('taxAuthorityLabel')}
            description={t('taxAuthorityDescription')}
          >
            <Select
              value={taxAuthorityId || '__none__'}
              onValueChange={(value) => {
                const nextAuthorityId = value && value !== '__none__' ? value : '';
                setTaxAuthorityId(nextAuthorityId);
                setTaxCentreId('');
              }}
              disabled={createOrganization.isPending || taxAuthoritiesQuery.isPending}
            >
              <SelectTrigger id="organization-tax-authority" className="h-14 w-full text-base">
                <SelectValue>
                  {selectedTaxAuthority ? (
                    <span className="flex min-w-0 items-center gap-3">
                      <TaxReferenceLogo
                        src={selectedTaxAuthority.logoUrl}
                        fallback={countryCodeToFlagEmoji(countryCode)}
                      />
                      <span className="truncate">{selectedTaxAuthority.name}</span>
                    </span>
                  ) : (
                    t('taxAuthorityPlaceholder')
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t('taxOptionalChoice')}</SelectItem>
                {taxAuthorities.map((authority) => (
                  <SelectItem key={authority.id} value={authority.id}>
                    <span className="flex min-w-0 items-center gap-3">
                      <TaxReferenceLogo
                        src={authority.logoUrl}
                        fallback={countryCodeToFlagEmoji(countryCode)}
                      />
                      <span className="truncate">{authority.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {taxAuthoritiesQuery.isPending && (
              <p className="text-muted-foreground mt-2 text-sm">{t('taxAuthoritiesLoading')}</p>
            )}
            {taxAuthoritiesQuery.isError && (
              <p className="text-destructive mt-2 text-sm" role="alert">
                {t('taxAuthoritiesLoadError')}
              </p>
            )}
            {!taxAuthoritiesQuery.isPending &&
              !taxAuthoritiesQuery.isError &&
              taxAuthorities.length === 0 && (
                <p className="text-muted-foreground mt-2 text-sm">{t('taxAuthoritiesEmpty')}</p>
              )}
          </FormField>

          <FormField
            id="organization-tax-centre"
            label={t('taxCentreLabel')}
            description={t('taxCentreDescription')}
            error={validationError(!fiscalIsValid, t('taxCentreRequiresAuthority'))}
          >
            <Popover open={taxCentreSelectOpen} onOpenChange={setTaxCentreSelectOpen}>
              <PopoverTrigger
                render={
                  <Button
                    id="organization-tax-centre"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={taxCentreSelectOpen}
                    disabled={
                      createOrganization.isPending || !taxAuthorityId || taxCentresQuery.isPending
                    }
                    className="h-14 w-full justify-between px-4 text-base font-normal"
                  />
                }
              >
                {selectedTaxCentre ? (
                  <span className="flex min-w-0 items-center gap-3">
                    <TaxReferenceLogo
                      src={selectedTaxAuthority?.logoUrl}
                      fallback={countryCodeToFlagEmoji(countryCode)}
                    />
                    <span className="truncate">{selectedTaxCentre.name}</span>
                  </span>
                ) : (
                  <span className="text-muted-foreground truncate">
                    {t(taxAuthorityId ? 'taxCentrePlaceholder' : 'taxCentreSelectAuthority')}
                  </span>
                )}
                <HugeiconsIcon
                  icon={ChevronDownIcon}
                  className="size-4 shrink-0 opacity-50"
                  aria-hidden
                />
              </PopoverTrigger>
              <PopoverContent className="w-(--anchor-width) min-w-0 p-0" align="start">
                <Command>
                  <CommandInput placeholder={t('taxCentreSearchPlaceholder')} />
                  <CommandList>
                    <CommandEmpty>
                      {activeTaxCentres.length > 0 ? t('taxCentreNoSearchResults') : null}
                    </CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value={t('taxOptionalChoice')}
                        onSelect={() => {
                          setTaxCentreId('');
                          setTaxCentreSelectOpen(false);
                        }}
                      >
                        <HugeiconsIcon
                          icon={Checkmark}
                          className={taxCentreId ? 'size-4 opacity-0' : 'size-4 opacity-100'}
                          aria-hidden
                        />
                        {t('taxOptionalChoice')}
                      </CommandItem>
                      {activeTaxCentres.map((centre) => (
                        <CommandItem
                          key={centre.id}
                          value={`${centre.name} ${centre.category ?? ''} ${centre.city ?? ''}`}
                          onSelect={() => {
                            setTaxCentreId(centre.id);
                            setTaxCentreSelectOpen(false);
                          }}
                        >
                          <HugeiconsIcon
                            icon={Checkmark}
                            className={
                              taxCentreId === centre.id ? 'size-4 opacity-100' : 'size-4 opacity-0'
                            }
                            aria-hidden
                          />
                          <TaxReferenceLogo
                            src={selectedTaxAuthority?.logoUrl}
                            fallback={countryCodeToFlagEmoji(countryCode)}
                          />
                          <span className="min-w-0">
                            <span className="block truncate">{centre.name}</span>
                            {(centre.category || centre.city) && (
                              <span className="text-muted-foreground block truncate text-xs">
                                {[centre.category, centre.city].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {taxCentresQuery.isPending && taxAuthorityId && (
              <p className="text-muted-foreground mt-2 text-sm">{t('taxCentresLoading')}</p>
            )}
            {taxCentresQuery.isError && (
              <p className="text-destructive mt-2 text-sm" role="alert">
                {t('taxCentresLoadError')}
              </p>
            )}
            {!taxCentresQuery.isPending &&
              !taxCentresQuery.isError &&
              taxAuthorityId &&
              activeTaxCentres.length === 0 && (
                <p className="text-muted-foreground mt-2 text-sm">{t('taxCentresEmpty')}</p>
              )}
          </FormField>
        </div>
      ),
    },

    {
      id: 'contact',
      title: t('contactStep'),
      description: t('contactStepDescription'),
      isValid: contactIsValid,
      content: (
        <div className="space-y-5">
          {/* Website */}
          <FormField
            id="organization-website"
            label={t('websiteLabel')}
            description={t('websiteHint')}
            help={organizationFieldHelp(
              t('websiteLabel'),
              t('websiteHelp'),
              t('websiteExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              !!websiteUrl.trim() && !isOptionalHttpsUrl(websiteUrl),
              t('websiteValidationHint'),
            )}
          >
            <UrlInput
              id="organization-website"
              value={websiteUrl}
              onChange={setWebsiteUrl}
              placeholder="https://"
              showFavicon
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Contact email */}
          <FormField
            id="organization-contact-email"
            label={t('contactEmailLabel')}
            description={t('contactEmailHint')}
            help={organizationFieldHelp(
              t('contactEmailLabel'),
              t('contactEmailHelp'),
              t('contactEmailExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              !!contactEmail.trim() && !EMAIL_PATTERN.test(contactEmail.trim()),
              t('emailValidationHint'),
            )}
          >
            <EmailInput
              id="organization-contact-email"
              value={contactEmail}
              onChange={setContactEmail}
              placeholder={t('contactEmailPlaceholder')}
              autoComplete="email"
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Contact phone */}
          <FormField
            id="organization-contact-phone"
            label={t('contactPhoneLabel')}
            description={t('contactPhoneHint')}
            help={organizationFieldHelp(
              t('contactPhoneLabel'),
              t('contactPhoneHelp'),
              t('contactPhoneExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              !!contactPhone.trim() && !PHONE_PATTERN.test(normalizePhone(contactPhone)),
              t('phoneValidationHint'),
            )}
          >
            <PhoneInput
              id="organization-contact-phone"
              value={contactPhone}
              onChange={setContactPhone}
              placeholder={t('contactPhonePlaceholder')}
              defaultCountry={countryCode}
              allowedCountryCode={countryCode}
              disabled={createOrganization.isPending}
            />
          </FormField>
        </div>
      ),
    },

    // ────────────────────────────────────────────────────────────────
    // ÉTAPE 4 — VITRINE
    // ────────────────────────────────────────────────────────────────
    {
      id: 'branding',
      title: t('brandingStep'),
      description: t('brandingStepDescription'),
      isValid: publicProfileIsValid,
      content: (
        <div className="space-y-5">
          <OrganizationMarketplaceIntro />

          <BooleanSetting
            id="organization-marketplace-enabled"
            label={t('marketplaceEnabledOption')}
            description={t('marketplaceEnabledDescription')}
            checked={marketplaceEnabled}
            onCheckedChange={setMarketplaceEnabled}
            disabled={createOrganization.isPending}
          />

          {/* Marketplace slug */}
          <FormField
            id="organization-slug"
            label={t('slugLabel')}
            required={marketplaceEnabled}
            description={t('slugHint')}
            help={organizationFieldHelp(
              t('slugLabel'),
              t('slugHelp'),
              t('slugExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              marketplaceEnabled && !isValidSlug(slug),
              t('slugValidationHint'),
            )}
          >
            <SlugGeneratorField
              id="organization-slug"
              source={tradeName.trim() || legalName}
              value={slug}
              onRegenerate={setSlug}
              onChange={setSlug}
              inputLabel={t('slugLabel')}
              regenerateLabel={t('slugRegenerate')}
              disabled={createOrganization.isPending || !marketplaceEnabled}
            />
          </FormField>

          {/* Short description */}
          <FormField
            id="organization-short-description"
            label={t('shortDescriptionLabel')}
            description={t('shortDescriptionHint')}
            help={organizationFieldHelp(
              t('shortDescriptionLabel'),
              t('shortDescriptionHelp'),
              t('shortDescriptionExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              shortDescription.length > 200,
              t('shortDescriptionValidationHint'),
            )}
          >
            <TextareaField
              id="organization-short-description"
              value={shortDescription}
              onChange={setShortDescription}
              placeholder={t('shortDescriptionPlaceholder')}
              maxLength={200}
              rows={3}
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Long description */}
          <FormField
            id="organization-long-description"
            label={t('longDescriptionLabel')}
            description={t('longDescriptionHint')}
            help={organizationFieldHelp(
              t('longDescriptionLabel'),
              t('longDescriptionHelp'),
              t('longDescriptionExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              longDescription.length > 20_000,
              t('longDescriptionValidationHint'),
            )}
          >
            <TextareaField
              id="organization-long-description"
              value={longDescription}
              onChange={setLongDescription}
              placeholder={t('longDescriptionPlaceholder')}
              maxLength={20_000}
              rows={5}
              autoResize
              disabled={createOrganization.isPending}
            />
          </FormField>
        </div>
      ),
    },

    {
      id: 'images',
      title: t('imagesStep'),
      description: t('imagesStepDescription'),
      isValid: imagesAreValid,
      content: (
        <div className="space-y-5">
          {/* Logo */}
          <FormField
            id="organization-logo-url"
            label={t('logoUrlLabel')}
            description={t('logoUrlHint')}
            help={organizationFieldHelp(
              t('logoUrlLabel'),
              t('logoUrlHelp'),
              t('logoUrlExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={
              imageErrors.logo ||
              validationError(!isOptionalOrganizationImageUrl(logoUrl), t('logoUrlValidationHint'))
            }
          >
            <ImageInput
              id="organization-logo-url"
              value={logoImage}
              onChange={(file) => {
                setLogoImage(file);
                setImageErrors((current) => ({ ...current, logo: '' }));
              }}
              onError={(message) =>
                setImageErrors((current) => ({ ...current, logo: message ?? '' }))
              }
              upload={uploadAsset}
              onDelete={(file) => deleteOrganizationAsset.mutateAsync(file.id)}
              onUploadReady={(file) => persistDraftImage('logoImage', file)}
              onUploadRollback={() => persistDraftImage('logoImage', logoImage)}
              labels={imageInputLabels}
              ariaLabel={t('logoUrlLabel')}
              onUploadStateChange={(isUploading) =>
                setImageUploads((current) => ({ ...current, logo: isUploading }))
              }
              variant="avatar"
              aspect="square"
              objectFit="contain"
              accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Cover image */}
          <FormField
            id="organization-cover-url"
            label={t('coverUrlLabel')}
            description={t('coverUrlHint')}
            help={organizationFieldHelp(
              t('coverUrlLabel'),
              t('coverUrlHelp'),
              t('coverUrlExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={
              imageErrors.cover ||
              validationError(
                !isOptionalOrganizationImageUrl(coverUrl),
                t('coverUrlValidationHint'),
              )
            }
          >
            <ImageInput
              id="organization-cover-url"
              value={coverImage}
              onChange={(file) => {
                setCoverImage(file);
                setImageErrors((current) => ({ ...current, cover: '' }));
              }}
              onError={(message) =>
                setImageErrors((current) => ({ ...current, cover: message ?? '' }))
              }
              upload={uploadAsset}
              onDelete={(file) => deleteOrganizationAsset.mutateAsync(file.id)}
              onUploadReady={(file) => persistDraftImage('coverImage', file)}
              onUploadRollback={() => persistDraftImage('coverImage', coverImage)}
              labels={imageInputLabels}
              ariaLabel={t('coverUrlLabel')}
              onUploadStateChange={(isUploading) =>
                setImageUploads((current) => ({ ...current, cover: isUploading }))
              }
              aspect="wide"
              accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Login background */}
          <FormField
            id="organization-login-background-url"
            label={t('loginBackgroundUrlLabel')}
            description={t('loginBackgroundUrlHint')}
            help={organizationFieldHelp(
              t('loginBackgroundUrlLabel'),
              t('loginBackgroundUrlHelp'),
              t('loginBackgroundUrlExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={
              imageErrors.loginBackground ||
              validationError(
                !isOptionalOrganizationImageUrl(loginBackgroundUrl),
                t('loginBackgroundUrlValidationHint'),
              )
            }
          >
            <ImageInput
              id="organization-login-background-url"
              value={loginBackgroundImage}
              onChange={(file) => {
                setLoginBackgroundImage(file);
                setImageErrors((current) => ({ ...current, loginBackground: '' }));
              }}
              onError={(message) =>
                setImageErrors((current) => ({ ...current, loginBackground: message ?? '' }))
              }
              upload={uploadAsset}
              onDelete={(file) => deleteOrganizationAsset.mutateAsync(file.id)}
              onUploadReady={(file) => persistDraftImage('loginBackgroundImage', file)}
              onUploadRollback={() =>
                persistDraftImage('loginBackgroundImage', loginBackgroundImage)
              }
              labels={imageInputLabels}
              ariaLabel={t('loginBackgroundUrlLabel')}
              onUploadStateChange={(isUploading) =>
                setImageUploads((current) => ({
                  ...current,
                  loginBackground: isUploading,
                }))
              }
              aspect="wide"
              accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              disabled={createOrganization.isPending}
            />
          </FormField>
        </div>
      ),
    },

    {
      id: 'appearance',
      title: t('appearanceStep'),
      description: t('appearanceStepDescription'),
      isValid: appearanceIsValid,
      content: (
        <div className="space-y-5">
          <section className="border-border/80 bg-muted/20 border-l-3 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t('themeToolsTitle')}</p>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                {t('themeToolsDescription')}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setThemeProposalOpen(true)}
                disabled={createOrganization.isPending}
                className="h-10 gap-2"
              >
                <Palette className="size-4" aria-hidden="true" />
                {t('themeProposalOpen')}
              </Button>
              <Button
                type="button"
                onClick={() => setPortalPreviewOpen(true)}
                disabled={createOrganization.isPending}
                className="h-10 gap-2"
              >
                <Eye className="size-4" aria-hidden="true" />
                {t('portalPreviewOpen')}
              </Button>
            </div>
          </section>

          {/* Login hero text */}
          <FormField
            id="organization-login-hero-text"
            label={t('loginHeroTextLabel')}
            description={t('loginHeroTextHint')}
            help={organizationFieldHelp(
              t('loginHeroTextLabel'),
              t('loginHeroTextHelp'),
              t('loginHeroTextExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(loginHeroText.length > 300, t('loginHeroTextValidationHint'))}
          >
            <Input
              id="organization-login-hero-text"
              className="h-12"
              value={loginHeroText}
              onChange={(event) => setLoginHeroText(event.target.value)}
              placeholder={t('loginHeroTextPlaceholder')}
              maxLength={300}
              disabled={createOrganization.isPending}
            />
          </FormField>

          {/* Primary color */}
          <FormField
            id="organization-primary-color"
            label={t('primaryColorLabel')}
            description={t('primaryColorHint')}
            help={organizationFieldHelp(
              t('primaryColorLabel'),
              t('primaryColorHelp'),
              t('primaryColorExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              !!primaryColor.trim() && !COLOR_PATTERN.test(primaryColor.trim()),
              t('primaryColorValidationHint'),
            )}
          >
            <ColorSelector
              id="organization-primary-color"
              label={t('primaryColorLabel')}
              value={primaryColor}
              onChange={setPrimaryColor}
              chooseLabel={t('colorChooseLabel')}
              defaultLabel={t('themeDefaultLabel')}
              tonesLabel={t('colorTonesLabel')}
              resetLabel={t('colorResetLabel')}
              disabled={createOrganization.isPending}
            />
          </FormField>

          <FormField
            id="organization-secondary-color"
            label={t('secondaryColorLabel')}
            description={t('secondaryColorHint')}
            help={organizationFieldHelp(
              t('secondaryColorLabel'),
              t('secondaryColorHelp'),
              t('secondaryColorExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              !!secondaryColor.trim() && !COLOR_PATTERN.test(secondaryColor.trim()),
              t('secondaryColorValidationHint'),
            )}
          >
            <ColorSelector
              id="organization-secondary-color"
              label={t('secondaryColorLabel')}
              value={secondaryColor}
              onChange={setSecondaryColor}
              chooseLabel={t('colorChooseLabel')}
              defaultLabel={t('themeDefaultLabel')}
              tonesLabel={t('colorTonesLabel')}
              resetLabel={t('colorResetLabel')}
              disabled={createOrganization.isPending}
            />
          </FormField>

          <FormField
            id="organization-accent-color"
            label={t('accentColorLabel')}
            description={t('accentColorHint')}
            help={organizationFieldHelp(
              t('accentColorLabel'),
              t('accentColorHelp'),
              t('accentColorExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            error={validationError(
              !!accentColor.trim() && !COLOR_PATTERN.test(accentColor.trim()),
              t('accentColorValidationHint'),
            )}
          >
            <ColorSelector
              id="organization-accent-color"
              label={t('accentColorLabel')}
              value={accentColor}
              onChange={setAccentColor}
              chooseLabel={t('colorChooseLabel')}
              defaultLabel={t('themeDefaultLabel')}
              tonesLabel={t('colorTonesLabel')}
              resetLabel={t('colorResetLabel')}
              disabled={createOrganization.isPending}
            />
          </FormField>

          <FormField
            id="organization-font-family"
            label={t('fontFamilyLabel')}
            description={t('fontFamilyHint')}
            help={organizationFieldHelp(
              t('fontFamilyLabel'),
              t('fontFamilyHelp'),
              t('fontFamilyExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
          >
            <div className="space-y-3">
              <Select
                value={fontFamily || '__default__'}
                onValueChange={(value) => {
                  const next = THEME_FONT_FAMILIES.find((item) => item === value);
                  setFontFamily(next ?? '');
                }}
                disabled={createOrganization.isPending}
              >
                <SelectTrigger id="organization-font-family" className="h-12 w-full text-base">
                  <SelectValue>
                    {fontFamily
                      ? fontFamily === 'system-ui'
                        ? 'System UI'
                        : fontFamily.charAt(0).toUpperCase() + fontFamily.slice(1)
                      : t('themeDefaultLabel')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__default__">{t('themeDefaultLabel')}</SelectItem>
                  {THEME_FONT_FAMILIES.map((value) => (
                    <SelectItem key={value} value={value}>
                      <span
                        style={{
                          fontFamily: organizationFontFamilyStack(value),
                        }}
                      >
                        {value === 'system-ui'
                          ? 'System UI'
                          : value.charAt(0).toUpperCase() + value.slice(1)}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="bg-muted/30 space-y-1 rounded-lg px-4 py-3">
                <p
                  className="text-foreground text-base font-semibold"
                  style={{
                    fontFamily: organizationFontFamilyStack(fontFamily || 'system-ui'),
                  }}
                >
                  {t('fontPreviewHeading')}
                </p>
                <p
                  className="text-muted-foreground text-sm leading-relaxed"
                  style={{
                    fontFamily: organizationFontFamilyStack(fontFamily || 'system-ui'),
                  }}
                >
                  {t('fontPreviewParagraph')}
                </p>
              </div>
            </div>
          </FormField>

          <FormField
            id="organization-border-radius"
            label={t('borderRadiusLabel')}
            description={t('borderRadiusHint')}
            help={organizationFieldHelp(
              t('borderRadiusLabel'),
              t('borderRadiusHelp'),
              t('borderRadiusExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
          >
            <div className="space-y-3">
              <Select
                value={borderRadius || '__default__'}
                onValueChange={(value) => {
                  const next = THEME_BORDER_RADII.find((item) => item === value);
                  setBorderRadius(next ?? '');
                }}
                disabled={createOrganization.isPending}
              >
                <SelectTrigger id="organization-border-radius" className="h-12 w-full text-base">
                  <SelectValue>
                    {borderRadiusOptions.find((option) => option.value === borderRadius)?.label ??
                      t('themeDefaultLabel')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__default__">{t('themeDefaultLabel')}</SelectItem>
                  {borderRadiusOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="border-border bg-muted/30 space-y-2 rounded-lg border p-4">
                <p className="text-muted-foreground text-sm font-medium">
                  {t('borderRadiusPreviewTitle')}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-4 text-base"
                  style={{
                    borderRadius: BORDER_RADIUS_PREVIEW[borderRadius || 'md'],
                  }}
                  tabIndex={-1}
                >
                  {t('borderRadiusPreviewButton')}
                </Button>
              </div>
            </div>
          </FormField>
        </div>
      ),
    },

    {
      id: 'preferences',
      title: t('preferencesStep'),
      description: t('preferencesStepDescription'),
      isValid: preferencesAreValid,
      content: (
        <div className="space-y-5">
          {/* Fiscal year start month */}
          <FormField
            id="organization-fiscal-year-start-month"
            label={t('fiscalYearStartMonthLabel')}
            description={t('fiscalYearStartMonthHint')}
            help={organizationFieldHelp(
              t('fiscalYearStartMonthLabel'),
              t('fiscalYearStartMonthHelp'),
              t('fiscalYearStartMonthExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
          >
            <Select
              value={String(fiscalYearStartMonth)}
              onValueChange={(value) => {
                const month = Number(value);
                if (Number.isInteger(month) && month >= 1 && month <= 12) {
                  setFiscalYearStartMonth(month);
                }
              }}
              disabled={createOrganization.isPending}
            >
              <SelectTrigger
                id="organization-fiscal-year-start-month"
                className="h-12 w-full text-base"
              >
                <SelectValue>
                  {new Intl.DateTimeFormat(intlLocale, {
                    month: 'long',
                    timeZone: 'UTC',
                  }).format(new Date(Date.UTC(2020, fiscalYearStartMonth - 1, 1)))}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, index) => {
                  const month = index + 1;
                  const label = new Intl.DateTimeFormat(intlLocale, {
                    month: 'long',
                    timeZone: 'UTC',
                  }).format(new Date(Date.UTC(2020, index, 1)));
                  return (
                    <SelectItem key={month} value={String(month)}>
                      {label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </FormField>

          {/* Require declaration review */}
          <BooleanSetting
            id="organization-require-declaration-review"
            label={t('requireDeclarationReviewLabel')}
            description={t('requireDeclarationReviewDescription')}
            help={organizationFieldHelp(
              t('requireDeclarationReviewLabel'),
              t('requireDeclarationReviewHelp'),
              t('requireDeclarationReviewExample'),
              t('fieldHelpButtonLabel'),
              t('fieldHelpExampleLabel'),
            )}
            checked={requireDeclarationReview}
            onCheckedChange={setRequireDeclarationReview}
            disabled={createOrganization.isPending}
          />
        </div>
      ),
    },
  ];

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU
  // ══════════════════════════════════════════════════════════════════════════

  return (
    <div className="grid h-full min-h-0 w-full grid-rows-1 gap-2 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <OrganizationThemeProposalDialog
        open={themeProposalOpen}
        onOpenChange={setThemeProposalOpen}
        initialPalette={{
          primaryColor,
          secondaryColor,
          accentColor,
        }}
        onApply={(palette) => {
          setPrimaryColor(palette.primaryColor);
          setSecondaryColor(palette.secondaryColor);
          setAccentColor(palette.accentColor);
        }}
      />
      <OrganizationPortalPreviewDialog
        open={portalPreviewOpen}
        onOpenChange={setPortalPreviewOpen}
        organizationName={tradeName.trim() || legalName}
        logoUrl={logoUrl}
        coverUrl={coverUrl}
        loginBackgroundUrl={loginBackgroundUrl}
        heroText={loginHeroText}
        theme={previewTheme}
      />
      <OrganizationCreateVisual className="hidden lg:flex" />
      <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 lg:px-6">
        <div className="mx-auto w-full max-w-2xl space-y-6">
          {!draftReady ? (
            <div className="flex min-h-full items-center justify-center">
              <FormTransitionStatus
                label={t('restoringDraft')}
                subtitle={t('restoringDraftSubtitle')}
                className="min-h-0 py-0"
              />
            </div>
          ) : (
            <>
              {!submissionProgress && (
                <header className="space-y-3">
                  <Link
                    href={dashboardPaths.home}
                    className="text-primary inline-flex min-h-12 items-center gap-2 text-base font-medium underline-offset-4 hover:underline"
                  >
                    <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5 shrink-0" aria-hidden />
                    {t('backToOrganizations')}
                  </Link>
                  <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
                    {t('eyebrow')}
                  </p>
                  <h1 className="text-3xl font-semibold tracking-tight">{t('createTitle')}</h1>
                  <p className="text-muted-foreground text-base">{t('createDescription')}</p>
                </header>
              )}

              <form onSubmit={handleFormSubmit} className="flex flex-col gap-6" noValidate>
                <AnimatePresence mode="wait" initial={false}>
                  {submissionProgress ? (
                    <OrganizationCreationProgress
                      key="creation-progress"
                      stage={submissionProgress}
                      isExiting={isProgressExiting}
                      marketplaceEnabled={marketplaceEnabled}
                    />
                  ) : (
                    <motion.div
                      key="organization-form"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8, height: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="space-y-6"
                    >
                      <AnimatePresence initial={false}>
                        {error && (
                          <FormAlert
                            key="organization-error"
                            alert={error}
                            onDismiss={() => setError(null)}
                          />
                        )}
                      </AnimatePresence>
                      <StepForm
                        steps={steps}
                        showRequiredFieldsLegend
                        currentStepId={currentStepId}
                        completedStepIds={completedStepIds}
                        onStepChange={handleStepChange}
                        onValidationAttempt={handleValidationAttempt}
                        onComplete={handleSubmit}
                        isPending={createOrganization.isPending || isPreparingSubmission}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

CreateOrganizationFlow.displayName = 'CreateOrganizationFlow';
