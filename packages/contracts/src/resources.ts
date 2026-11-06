// ⚠️  FICHIER AUTO-GÉNÉRÉ — ne pas éditer manuellement.
// Source     : packages/contracts/openapi.json
// Générateur : packages/contracts/scripts/generate.ts
// Régénérer  : pnpm contracts:all
//
// Contient :
//   1. Tous les schémas OpenAPI, ré-exportés à plat et groupés par domaine
//   2. Tous les enums extraits des propriétés de schémas
//   3. Pour chaque opération : Query / PathParams / Header / Body / Response
//
// Exemples :
//   import type {
//     UserResponse,                                  // schéma
//     ConsentStatusItemDtoStatus,                    // enum extrait
//     AuthControllerLoginEndpointBody,               // body d'un endpoint
//     AuthControllerLoginEndpointResponse,           // réponse d'un endpoint
//     AccountingEntriesControllerListQuery,          // query params
//     InvitationsPublicControllerAcceptPathParams,   // path params
//   } from '@guc/contracts';

import type { components, operations, paths } from './api.js';

type S = components['schemas'];
type O = operations;

export type { components, operations, paths };

// ═════════════════════════════════════════════════════════════
// 1. SCHEMAS
// ═════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────
// ME — profil, sessions, MFA factors, devices, consents
// ─────────────────────────────────────────────────────────────
export type ConfirmTotpRequest = S['ConfirmTotpRequest'];
export type ConsentHistoryEntryDto = S['ConsentHistoryEntryDto'];
export type ConsentStatusItemDto = S['ConsentStatusItemDto'];
export type DeviceResponseDto = S['DeviceResponseDto'];
export type EnrollTotpRequest = S['EnrollTotpRequest'];
export type EnrollTotpResponseDto = S['EnrollTotpResponseDto'];
export type HeartbeatDeviceRequest = S['HeartbeatDeviceRequest'];
export type ListConsentsResponseDto = S['ListConsentsResponseDto'];
export type MfaFactorResponseDto = S['MfaFactorResponseDto'];
export type RecordConsentRequest = S['RecordConsentRequest'];
export type RecordConsentResponseDto = S['RecordConsentResponseDto'];
export type RecoveryCodeMetadataDto = S['RecoveryCodeMetadataDto'];
export type RecoveryCodesListResponseDto = S['RecoveryCodesListResponseDto'];
export type RegenerateRecoveryCodesRequest = S['RegenerateRecoveryCodesRequest'];
export type RegenerateRecoveryCodesResponseDto = S['RegenerateRecoveryCodesResponseDto'];
export type RegisterDeviceRequest = S['RegisterDeviceRequest'];
export type RevokeAllExceptCurrentRequest = S['RevokeAllExceptCurrentRequest'];
export type RevokeAllResponseDto = S['RevokeAllResponseDto'];
export type RevokeDeviceRequest = S['RevokeDeviceRequest'];
export type RevokeMfaFactorRequest = S['RevokeMfaFactorRequest'];
export type RevokeSessionRequest = S['RevokeSessionRequest'];
export type SessionResponseDto = S['SessionResponseDto'];
export type UpdateDeviceRequest = S['UpdateDeviceRequest'];
export type UpdateUserRequest = S['UpdateUserRequest'];
export type UserResponse = S['UserResponse'];

// ─────────────────────────────────────────────────────────────
// AUTH — inscription, connexion, MFA, OAuth, mots de passe
// ─────────────────────────────────────────────────────────────
export type AcceptedConsentItem = S['AcceptedConsentItem'];
export type ListOAuthIdentitiesResponseDto = S['ListOAuthIdentitiesResponseDto'];
export type LoginRequest = S['LoginRequest'];
export type LoginResponse = S['LoginResponse'];
export type LoginWithOrganizationResponse = S['LoginWithOrganizationResponse'];
export type LogoutRequest = S['LogoutRequest'];
export type LogoutResponse = S['LogoutResponse'];
export type MfaChallengeRequest = S['MfaChallengeRequest'];
export type MfaChallengeResponse = S['MfaChallengeResponse'];
export type MfaRequiredResponse = S['MfaRequiredResponse'];
export type OAuthAuthorizationResponse = S['OAuthAuthorizationResponse'];
export type OAuthErrorResponse = S['OAuthErrorResponse'];
export type OAuthIdentityResponse = S['OAuthIdentityResponse'];
export type OAuthLinkRequest = S['OAuthLinkRequest'];
export type OAuthLinkResponse = S['OAuthLinkResponse'];
export type OAuthUnlinkRequest = S['OAuthUnlinkRequest'];
export type OAuthUnlinkResponse = S['OAuthUnlinkResponse'];
export type OrganizationContextDto = S['OrganizationContextDto'];
export type PasswordResetConfirmRequest = S['PasswordResetConfirmRequest'];
export type PasswordResetConfirmResponse = S['PasswordResetConfirmResponse'];
export type PasswordResetRequest = S['PasswordResetRequest'];
export type PasswordResetRequestResponse = S['PasswordResetRequestResponse'];
export type PasswordResetResendRequest = S['PasswordResetResendRequest'];
export type PasswordResetResendResponse = S['PasswordResetResendResponse'];
export type PasswordResetVerifyCodeRequest = S['PasswordResetVerifyCodeRequest'];
export type PasswordResetVerifyCodeResponse = S['PasswordResetVerifyCodeResponse'];
export type RegisterForOrgResponse = S['RegisterForOrgResponse'];
export type RegisterRequest = S['RegisterRequest'];
export type RegisterResponse = S['RegisterResponse'];
export type RegisterUserDto = S['RegisterUserDto'];
export type VerifyContactRequest = S['VerifyContactRequest'];
export type VerifyContactResendRequest = S['VerifyContactResendRequest'];
export type VerifyContactResendResponse = S['VerifyContactResendResponse'];
export type VerifyContactResponse = S['VerifyContactResponse'];

// ─────────────────────────────────────────────────────────────
// PLATFORM — USSD, users, organisations, curation marketplace
// ─────────────────────────────────────────────────────────────
export type AnonymizeUserRequest = S['AnonymizeUserRequest'];
export type ChangeUserStatusRequest = S['ChangeUserStatusRequest'];
export type ForceUnpublishRequest = S['ForceUnpublishRequest'];
export type ListOrganizationsResponseDto = S['ListOrganizationsResponseDto'];
export type UpdateFeatureRequest = S['UpdateFeatureRequest'];
export type UssdWebhookInputRequest = S['UssdWebhookInputRequest'];
export type UssdWebhookResponseBody = S['UssdWebhookResponseBody'];

// ─────────────────────────────────────────────────────────────
// ORGANIZATIONS — création, profil, branding, publication
// ─────────────────────────────────────────────────────────────
export type CreateOrganizationRequest = S['CreateOrganizationRequest'];
export type CreateOrganizationResponse = S['CreateOrganizationResponse'];
export type FiscalYearResponse = S['FiscalYearResponse'];
export type ListMarketplaceOrganizationsResponseDto = S['ListMarketplaceOrganizationsResponseDto'];
export type MarketplacePublicationStateDto = S['MarketplacePublicationStateDto'];
export type OrganizationResponse = S['OrganizationResponse'];
export type PublicOrganizationDetails = S['PublicOrganizationDetails'];
export type PublicOrganizationLookup = S['PublicOrganizationLookup'];
export type PublicOrganizationSummary = S['PublicOrganizationSummary'];
export type PublishMarketplaceRequest = S['PublishMarketplaceRequest'];
export type SoftCloseOrganizationRequest = S['SoftCloseOrganizationRequest'];
export type ThemeRequest = S['ThemeRequest'];
export type UnpublishMarketplaceRequest = S['UnpublishMarketplaceRequest'];
export type UpdateOrganizationBrandingRequest = S['UpdateOrganizationBrandingRequest'];
export type UpdateOrganizationRequest = S['UpdateOrganizationRequest'];

// ─────────────────────────────────────────────────────────────
// ORGANIZATION — identifiants & vérifications
// ─────────────────────────────────────────────────────────────
export type CreateIdentifierRequest = S['CreateIdentifierRequest'];
export type CreateIdentifierSchemeRequest = S['CreateIdentifierSchemeRequest'];
export type CreateVerificationRequest = S['CreateVerificationRequest'];
export type IdentifierResponse = S['IdentifierResponse'];
export type ListIdentifiersResponseDto = S['ListIdentifiersResponseDto'];
export type ListVerificationsResponseDto = S['ListVerificationsResponseDto'];
export type UpdateIdentifierRequest = S['UpdateIdentifierRequest'];
export type UpdateIdentifierSchemeRequest = S['UpdateIdentifierSchemeRequest'];
export type VerificationResponse = S['VerificationResponse'];
export type VerifyIdentifierRequest = S['VerifyIdentifierRequest'];

// ─────────────────────────────────────────────────────────────
// ORGANIZATION — memberships, grants, invitations
// ─────────────────────────────────────────────────────────────
export type AcceptInvitationResponseDto = S['AcceptInvitationResponseDto'];
export type AccessGrantResponse = S['AccessGrantResponse'];
export type CreateAccessGrantRequest = S['CreateAccessGrantRequest'];
export type CreateInvitationRequest = S['CreateInvitationRequest'];
export type CreateInvitationResponse = S['CreateInvitationResponse'];
export type InvitationResponse = S['InvitationResponse'];
export type ListAccessGrantsResponseDto = S['ListAccessGrantsResponseDto'];
export type ListInvitationsResponseDto = S['ListInvitationsResponseDto'];
export type ListMembershipsResponseDto = S['ListMembershipsResponseDto'];
export type MembershipResponse = S['MembershipResponse'];
export type PreviewInvitationResponseDto = S['PreviewInvitationResponseDto'];
export type RevokeAccessGrantRequest = S['RevokeAccessGrantRequest'];
export type UpdateInvitationRequest = S['UpdateInvitationRequest'];
export type UpdateMembershipStatusRequest = S['UpdateMembershipStatusRequest'];

// ─────────────────────────────────────────────────────────────
// ORGANIZATION — exercices fiscaux & mes organisations
// ─────────────────────────────────────────────────────────────
export type CloseFiscalYearRequest = S['CloseFiscalYearRequest'];
export type CreateFiscalYearRequest = S['CreateFiscalYearRequest'];
export type FiscalYearPeriodRequest = S['FiscalYearPeriodRequest'];
export type ListFiscalYearsResponseDto = S['ListFiscalYearsResponseDto'];
export type ListMyOrganizationsResponseDto = S['ListMyOrganizationsResponseDto'];
export type MyOrganizationItemDto = S['MyOrganizationItemDto'];

// ─────────────────────────────────────────────────────────────
// REFERENCE — pays, devises, locales
// ─────────────────────────────────────────────────────────────
export type CountryResponse = S['CountryResponse'];
export type CreateCountryRequest = S['CreateCountryRequest'];
export type CreateCurrencyRequest = S['CreateCurrencyRequest'];
export type CreateLocaleRequest = S['CreateLocaleRequest'];
export type CurrencyResponse = S['CurrencyResponse'];
export type ListCountriesResponseDto = S['ListCountriesResponseDto'];
export type ListCurrenciesResponseDto = S['ListCurrenciesResponseDto'];
export type ListLocalesResponseDto = S['ListLocalesResponseDto'];
export type LocaleResponse = S['LocaleResponse'];
export type UpdateCountryRequest = S['UpdateCountryRequest'];
export type UpdateCurrencyRequest = S['UpdateCurrencyRequest'];
export type UpdateLocaleRequest = S['UpdateLocaleRequest'];

// ─────────────────────────────────────────────────────────────
// REFERENCE — administrations & centres fiscaux
// ─────────────────────────────────────────────────────────────
export type CreateTaxAuthorityRequest = S['CreateTaxAuthorityRequest'];
export type CreateTaxCentreRequest = S['CreateTaxCentreRequest'];
export type ListTaxAuthoritiesResponseDto = S['ListTaxAuthoritiesResponseDto'];
export type ListTaxCentresResponseDto = S['ListTaxCentresResponseDto'];
export type TaxAuthorityResponse = S['TaxAuthorityResponse'];
export type TaxCentreResponse = S['TaxCentreResponse'];
export type UpdateTaxAuthorityRequest = S['UpdateTaxAuthorityRequest'];
export type UpdateTaxCentreRequest = S['UpdateTaxCentreRequest'];

// ─────────────────────────────────────────────────────────────
// REFERENCE — schémas d'identifiant & taux de change
// ─────────────────────────────────────────────────────────────
export type ConvertAmountRequest = S['ConvertAmountRequest'];
export type ConvertAmountResponse = S['ConvertAmountResponse'];
export type ExchangeRateResponse = S['ExchangeRateResponse'];
export type IdentifierSchemeResponse = S['IdentifierSchemeResponse'];
export type ListExchangeRatesResponseDto = S['ListExchangeRatesResponseDto'];
export type ListIdentifierSchemesResponseDto = S['ListIdentifierSchemesResponseDto'];

// ─────────────────────────────────────────────────────────────
// ACCOUNTING — catégories, écritures, périodes, tiers
// ─────────────────────────────────────────────────────────────
export type AccountingCategoryResponse = S['AccountingCategoryResponse'];
export type AccountingEntryResponse = S['AccountingEntryResponse'];
export type AccountingPeriodResponse = S['AccountingPeriodResponse'];
export type BusinessPartyResponse = S['BusinessPartyResponse'];
export type CancelAccountingEntryRequest = S['CancelAccountingEntryRequest'];
export type CorrectAccountingEntryRequest = S['CorrectAccountingEntryRequest'];
export type CreateAccountingCategoryRequest = S['CreateAccountingCategoryRequest'];
export type CreateAccountingEntryRequest = S['CreateAccountingEntryRequest'];
export type CreateAccountingPeriodRequest = S['CreateAccountingPeriodRequest'];
export type CreateBusinessPartyRequest = S['CreateBusinessPartyRequest'];
export type DocumentSequencePeekResponse = S['DocumentSequencePeekResponse'];
export type ListAccountingCategoriesResponseDto = S['ListAccountingCategoriesResponseDto'];
export type ListAccountingEntriesResponseDto = S['ListAccountingEntriesResponseDto'];
export type ListAccountingPeriodsResponseDto = S['ListAccountingPeriodsResponseDto'];
export type ListBusinessPartiesResponseDto = S['ListBusinessPartiesResponseDto'];
export type UpdateAccountingCategoryRequest = S['UpdateAccountingCategoryRequest'];
export type UpdateBusinessPartyRequest = S['UpdateBusinessPartyRequest'];

// ─────────────────────────────────────────────────────────────
// ACCESS CONTROL — permissions, rôles, rôles plateforme
// ─────────────────────────────────────────────────────────────
export type CreatePermissionRequest = S['CreatePermissionRequest'];
export type CreatePlatformRoleAssignmentRequest = S['CreatePlatformRoleAssignmentRequest'];
export type CreateRoleRequest = S['CreateRoleRequest'];
export type ListPermissionsResponseDto = S['ListPermissionsResponseDto'];
export type ListPlatformRoleAssignmentsResponseDto = S['ListPlatformRoleAssignmentsResponseDto'];
export type ListRolesResponseDto = S['ListRolesResponseDto'];
export type MyPermissionsResponseDto = S['MyPermissionsResponseDto'];
export type PermissionResponse = S['PermissionResponse'];
export type PlatformRoleAssignmentResponse = S['PlatformRoleAssignmentResponse'];
export type RevokePlatformRoleAssignmentRequest = S['RevokePlatformRoleAssignmentRequest'];
export type RolePermissionsResponseDto = S['RolePermissionsResponseDto'];
export type RoleResponse = S['RoleResponse'];
export type SetRolePermissionsRequest = S['SetRolePermissionsRequest'];
export type SetRolePermissionsResponse = S['SetRolePermissionsResponse'];
export type UpdatePermissionRequest = S['UpdatePermissionRequest'];
export type UpdateRoleRequest = S['UpdateRoleRequest'];

// ─────────────────────────────────────────────────────────────
// MARKETPLACE — articles du catalogue
// ─────────────────────────────────────────────────────────────
export type CatalogItemImageSummary = S['CatalogItemImageSummary'];
export type CatalogItemResponse = S['CatalogItemResponse'];
export type CreateCatalogItemRequest = S['CreateCatalogItemRequest'];
export type ListCatalogItemsResponseDto = S['ListCatalogItemsResponseDto'];
export type ListPublicCatalogItemsResponseDto = S['ListPublicCatalogItemsResponseDto'];
export type PublicCatalogItemDetails = S['PublicCatalogItemDetails'];
export type PublicCatalogItemSummary = S['PublicCatalogItemSummary'];
export type UpdateCatalogItemRequest = S['UpdateCatalogItemRequest'];

// ─────────────────────────────────────────────────────────────
// MARKETPLACE — catégories & attributs
// ─────────────────────────────────────────────────────────────
export type AttributeDefinitionResponse = S['AttributeDefinitionResponse'];
export type AttributeValueResponse = S['AttributeValueResponse'];
export type CategoryNode = S['CategoryNode'];
export type CategoryResponse = S['CategoryResponse'];
export type CategoryTreeResponseDto = S['CategoryTreeResponseDto'];
export type CreateAttributeDefinitionRequest = S['CreateAttributeDefinitionRequest'];
export type CreateCategoryRequest = S['CreateCategoryRequest'];
export type ListAttributeDefinitionsResponseDto = S['ListAttributeDefinitionsResponseDto'];
export type ListAttributeValuesForItemResponseDto = S['ListAttributeValuesForItemResponseDto'];
export type ListCategoriesResponseDto = S['ListCategoriesResponseDto'];
export type SetAttributeValueRequest = S['SetAttributeValueRequest'];
export type UpdateAttributeDefinitionRequest = S['UpdateAttributeDefinitionRequest'];
export type UpdateCategoryRequest = S['UpdateCategoryRequest'];

// ─────────────────────────────────────────────────────────────
// MARKETPLACE — images, types de produits, suggestions IA
// ─────────────────────────────────────────────────────────────
export type AcceptSuggestionRequest = S['AcceptSuggestionRequest'];
export type CreateImageRequest = S['CreateImageRequest'];
export type ImageResponse = S['ImageResponse'];
export type ListImagesResponseDto = S['ListImagesResponseDto'];
export type ListProductTypesResponseDto = S['ListProductTypesResponseDto'];
export type ListSuggestionsResponseDto = S['ListSuggestionsResponseDto'];
export type ProductTypeResponse = S['ProductTypeResponse'];
export type RejectSuggestionRequest = S['RejectSuggestionRequest'];
export type ReorderImagesRequest = S['ReorderImagesRequest'];
export type ReorderItemDto = S['ReorderItemDto'];
export type SuggestionResponse = S['SuggestionResponse'];
export type SuggestProductTypeRequest = S['SuggestProductTypeRequest'];
export type UpdateImageRequest = S['UpdateImageRequest'];

// ─────────────────────────────────────────────────────────────
// MISC — schémas non classés
// ─────────────────────────────────────────────────────────────
export type ChangePasswordRequest = S['ChangePasswordRequest'];
export type ChangePasswordResponse = S['ChangePasswordResponse'];
export type ProblemDetailsResponse = S['ProblemDetailsResponse'];
export type ProblemFieldErrorResponse = S['ProblemFieldErrorResponse'];
export type RefreshSessionResponse = S['RefreshSessionResponse'];

// ═════════════════════════════════════════════════════════════
// 2. ENUMS (extraits des propriétés de schémas)
// ═════════════════════════════════════════════════════════════

/** Type de consentement. Les 2 types (terms_of_use + personal_data_processing) doivent être acceptés à l’inscription. */
export type AcceptedConsentItemConsent = 'terms_of_use' | 'personal_data_processing';
/** Nature de l'invitation acceptée. */
export type AcceptInvitationResponseDtoKind = 'staff' | 'customer' | 'supplier';
/** Statut du grant (terminal = `revoked`). */
export type AccessGrantResponseStatus = 'active' | 'revoked';
/** Nature : `income` (recette) ou `expense` (dépense). **Immuable après création.** */
export type AccountingCategoryResponseKind = 'income' | 'expense';
/** Nature : `income` (recette) ou `expense` (dépense). **Immuable.** */
export type AccountingEntryResponseKind = 'income' | 'expense';
/** Mode de paiement connu de l’opération. */
export type AccountingEntryResponsePaymentMethod =
  'cash' | 'bank_transfer' | 'mobile_money' | 'other';
/** Statut dans le cycle de vie : `draft`, `validated`, `corrected` ou `cancelled`. */
export type AccountingEntryResponseStatus = 'draft' | 'validated' | 'corrected' | 'cancelled';
/** Statut : `open` (mutable via close) ou `closed` (terminal). */
export type AccountingPeriodResponseStatus = 'open' | 'closed';
/** Type de valeur. **Immuable** après création. */
export type AttributeDefinitionResponseValueType =
  'text' | 'number' | 'color' | 'select' | 'multiselect' | 'boolean';
/** Origine du rattachement du compte à ce tiers. `null` si `userId = null`. Valeurs : `landing`, `marketplace`, `invitation`, `manual`, `import`. */
export type BusinessPartyResponseSignupSource =
  'landing' | 'marketplace' | 'invitation' | 'manual' | 'import';
/** Nature : `product` (bien physique) ou `service` (prestation). **Immuable** après création. */
export type CatalogItemResponseKind = 'product' | 'service';
/** Statut cible. Les transitions sont validées par le service (`active` ↔ `locked`/`disabled`, pas de retour depuis `anonymized`). */
export type ChangeUserStatusRequestStatus = 'active' | 'locked' | 'disabled';
export type ConsentStatusItemDtoConsent = 'terms_of_use' | 'personal_data_processing';
/** Statut calculé : `up_to_date` (à jour), `pending_renewal` (version antérieure acceptée), `never_accepted` (aucune acceptation). */
export type ConsentStatusItemDtoStatus = 'up_to_date' | 'pending_renewal' | 'never_accepted';
/** Nouveau mode de paiement. */
export type CorrectAccountingEntryRequestPaymentMethod =
  'cash' | 'bank_transfer' | 'mobile_money' | 'other';
/** Nature : `income` (recette) ou `expense` (dépense). */
export type CreateAccountingCategoryRequestKind = 'income' | 'expense';
/** Nature : `income` (recette) ou `expense` (dépense). */
export type CreateAccountingEntryRequestKind = 'income' | 'expense';
/** Mode de paiement connu de l’opération. */
export type CreateAccountingEntryRequestPaymentMethod =
  'cash' | 'bank_transfer' | 'mobile_money' | 'other';
/** Type de valeur. **Immuable** après création. Détermine la forme autorisée pour `value` sur les assignations. */
export type CreateAttributeDefinitionRequestValueType =
  'text' | 'number' | 'color' | 'select' | 'multiselect' | 'boolean';
/** Nature : `product` (bien physique) ou `service`. */
export type CreateCatalogItemRequestKind = 'product' | 'service';
export type CreateIdentifierSchemeRequestKind =
  'tax_id' | 'company_registry' | 'national_id' | 'social_security' | 'other';
/** Nature de l'invitation. Défaut : `staff`. Détermine ce qui sera créé à l'acceptation (membership + grant vs business_party). */
export type CreateInvitationRequestInvitationKind = 'staff' | 'customer' | 'supplier';
/** Nature de l'invitation. */
export type CreateInvitationResponseKind = 'staff' | 'customer' | 'supplier';
/** Nature juridique : personne physique (`individual`) ou personne morale (`legal_entity`). **Immuable après création.** */
export type CreateOrganizationRequestKind = 'individual' | 'legal_entity';
/** Portée : `organization` (ressource org-scoped) ou `platform` (outil plateforme). DOIT être cohérent avec le préfixe du code. */
export type CreatePermissionRequestScopeKind = 'organization' | 'platform';
/** Portée du rôle. `organization` pour un rôle org-scoped (custom ou système type org_owner), `platform` pour un rôle plateforme (système uniquement). */
export type CreateRoleRequestScopeKind = 'organization' | 'platform';
export type CreateTaxAuthorityRequestKind =
  'tax' | 'customs' | 'social_security' | 'treasury' | 'other';
/** Type de contrôle effectué. */
export type CreateVerificationRequestCheckType = 'niu' | 'identity' | 'activity';
/** Résultat du contrôle. */
export type CreateVerificationRequestResult = 'pending' | 'verified' | 'failed' | 'unavailable';
/** Origine du contrôle. `manual_review` implique que l'appelant est un admin plateforme (checkedBy posé automatiquement). */
export type CreateVerificationRequestSource = 'manual_review' | 'integration';
/** Plateforme de l’appareil. **Immuable** après création — changer de plateforme = nouveau device. */
export type DeviceResponseDtoPlatform = 'web' | 'android' | 'ios' | 'desktop';
export type ExchangeRateResponseSource = 'fixed_parity' | 'central_bank' | 'provider' | 'manual';
/** Statut de l'exercice (`closed` est terminal). */
export type FiscalYearResponseStatus = 'open' | 'closed';
/** Résultat de la dernière vérification. `verified` ⟺ `verifiedAt` + `verificationSource` non null. */
export type IdentifierResponseVerificationResult =
  'pending' | 'verified' | 'failed' | 'unavailable';
/** Origine du résultat : revue manuelle ou intégration API. */
export type IdentifierResponseVerificationSource = 'manual_review' | 'integration';
/** Type d’identifiant. `tax_id` = identifiant fiscal (NIU), `company_registry` = registre du commerce (RCCM), `national_id` = pièce d’identité nationale (CNI), `social_security` = sécurité sociale, `other` = autre. */
export type IdentifierSchemeResponseKind =
  'tax_id' | 'company_registry' | 'national_id' | 'social_security' | 'other';
/** Nature de l'invitation. Détermine ce qui est créé à l'acceptation : `staff` → membership + grant, `customer`/`supplier` → business_party. */
export type InvitationResponseInvitationKind = 'staff' | 'customer' | 'supplier';
/** Statut du membership. */
export type MembershipResponseStatus = 'active' | 'suspended' | 'revoked';
/** Type de facteur. `totp` est le seul implémenté en Phase 3. `sms`, `email`, `webauthn` sont réservés. */
export type MfaFactorResponseDtoKind = 'totp' | 'sms' | 'email' | 'webauthn';
/** Nature de l'appartenance. Détermine vers quelle interface router : `staff` → `/o/<orgId>/dashboard`, `customer`/`supplier` → `/portal/<slug>`. */
export type MyOrganizationItemDtoKind = 'staff' | 'customer' | 'supplier';
/** Nom canonique du provider lié. */
export type OAuthIdentityResponseProvider = 'google' | 'facebook' | 'apple';
/** Provider dont le lien a été retiré (echo du path). */
export type OAuthUnlinkResponseProvider = 'google' | 'facebook' | 'apple';
/** Nature juridique : personne physique (`individual`) ou personne morale (`legal_entity`). **Immuable après création.** */
export type OrganizationResponseKind = 'individual' | 'legal_entity';
/** Statut de vérification du profil fiscal. Les transitions sont contrôlées par `state_transitions` (trigger DB). */
export type OrganizationResponseVerificationStatus =
  'to_complete' | 'in_verification' | 'verified' | 'to_correct' | 'suspended';
/** Portée de la permission. `organization` = ressource org-scoped, `platform` = outil plateforme. Immuable après création. */
export type PermissionResponseScopeKind = 'organization' | 'platform';
/** Nature de l'invitation. Détermine l'écran affiché au destinataire (« Vous êtes invité comme comptable » / « comme client » / etc.). */
export type PreviewInvitationResponseDtoKind = 'staff' | 'customer' | 'supplier';
/** Catégorisation métier large. Utilisée pour filtrer et grouper dans la marketplace publique. */
export type ProductTypeResponseScope =
  | 'fashion'
  | 'footwear'
  | 'electronics'
  | 'food'
  | 'home'
  | 'beauty'
  | 'service'
  | 'digital'
  | 'other';
/** Nature : `product` (bien physique) ou `service`. */
export type PublicCatalogItemDetailsKind = 'product' | 'service';
/** Nature : produit physique ou prestation de service. */
export type PublicCatalogItemSummaryKind = 'product' | 'service';
/** Type de consentement enregistré. */
export type RecordConsentRequestConsent = 'terms_of_use' | 'personal_data_processing';
export type RecordConsentResponseDtoConsent = 'terms_of_use' | 'personal_data_processing';
/** Plateforme — non modifiable après création. */
export type RegisterDeviceRequestPlatform = 'web' | 'android' | 'ios' | 'desktop';
/** Statut du compte (toujours `pending_verification` à l’inscription). Passe `active` après `verify-contact`. */
export type RegisterUserDtoStatus =
  'pending_verification' | 'active' | 'locked' | 'disabled' | 'anonymized';
/** Portée : `organization` (rôle org-scoped) ou `platform` (rôle plateforme). Immuable après création. */
export type RoleResponseScopeKind = 'organization' | 'platform';
/** Type d’administration. `tax` = impôts, `customs` = douanes, `social_security` = sécurité sociale, `treasury` = trésor, `other` = autre. */
export type TaxAuthorityResponseKind = 'tax' | 'customs' | 'social_security' | 'treasury' | 'other';
/** Valeur d'arrondi des coins. */
export type ThemeRequestBorderRadius = 'none' | 'sm' | 'md' | 'lg' | 'full';
/** Famille de police. */
export type ThemeRequestFontFamily = 'inter' | 'manrope' | 'geist' | 'system-ui';
export type UpdateIdentifierSchemeRequestKind =
  'tax_id' | 'company_registry' | 'national_id' | 'social_security' | 'other';
/** Nouveau statut. `revoked` est **terminal** — irréversible. Transitions valides : active↔suspended, active→revoked, suspended→revoked. */
export type UpdateMembershipStatusRequestStatus = 'active' | 'suspended' | 'revoked';
export type UpdateTaxAuthorityRequestKind =
  'tax' | 'customs' | 'social_security' | 'treasury' | 'other';
export type UserResponseStatus =
  'pending_verification' | 'active' | 'locked' | 'disabled' | 'anonymized';
/** Type de contrôle effectué. */
export type VerificationResponseCheckType = 'niu' | 'identity' | 'activity';
/** Résultat du contrôle. */
export type VerificationResponseResult = 'pending' | 'verified' | 'failed' | 'unavailable';
/** Origine du contrôle. `integration` = appel API, `manual_review` = revue humaine (checkedBy non null dans ce cas). */
export type VerificationResponseSource = 'manual_review' | 'integration';
/** Canal utilisé pour la vérification. */
export type VerifyContactResponseChannel = 'email' | 'phone';
/** Résultat de la vérification. `verified` exige `source` non null. */
export type VerifyIdentifierRequestResult = 'pending' | 'verified' | 'failed' | 'unavailable';
/** Origine du résultat. Requis si `result = verified`. */
export type VerifyIdentifierRequestSource = 'manual_review' | 'integration';

// ═════════════════════════════════════════════════════════════
// 3. OPERATIONS (Query / PathParams / Header / Body / Response)
// ═════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────
// AccessGrantsController
// ─────────────────────────────────────────────────────────────
// POST /v1/organizations/{organizationId}/memberships/{membershipId}/access/grants
export type AccessGrantsControllerCreatePathParams = NonNullable<
  O['AccessGrantsController_create']['parameters']['path']
>;
export type AccessGrantsControllerCreateBody = NonNullable<
  O['AccessGrantsController_create']['requestBody']
>['content']['application/json'];
export type AccessGrantsControllerCreateResponse =
  O['AccessGrantsController_create']['responses']['201']['content']['application/json'];

// GET /v1/organizations/{organizationId}/access/grants
export type AccessGrantsControllerListQuery = NonNullable<
  O['AccessGrantsController_list']['parameters']['query']
>;
export type AccessGrantsControllerListPathParams = NonNullable<
  O['AccessGrantsController_list']['parameters']['path']
>;
export type AccessGrantsControllerListResponse =
  O['AccessGrantsController_list']['responses']['200']['content']['application/json'];

// DELETE /v1/organizations/{organizationId}/access/grants/{grantId}
export type AccessGrantsControllerRevokePathParams = NonNullable<
  O['AccessGrantsController_revoke']['parameters']['path']
>;
export type AccessGrantsControllerRevokeBody = NonNullable<
  O['AccessGrantsController_revoke']['requestBody']
>['content']['application/json'];
export type AccessGrantsControllerRevokeResponse =
  O['AccessGrantsController_revoke']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// AccountingCategoriesController
// ─────────────────────────────────────────────────────────────
// POST /v1/accounting/categories
export type AccountingCategoriesControllerCreateBody = NonNullable<
  O['AccountingCategoriesController_create']['requestBody']
>['content']['application/json'];
export type AccountingCategoriesControllerCreateResponse =
  O['AccountingCategoriesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/accounting/categories/{id}
export type AccountingCategoriesControllerDeletePathParams = NonNullable<
  O['AccountingCategoriesController_delete']['parameters']['path']
>;

// GET /v1/accounting/categories/{id}
export type AccountingCategoriesControllerFindByIdPathParams = NonNullable<
  O['AccountingCategoriesController_findById']['parameters']['path']
>;
export type AccountingCategoriesControllerFindByIdResponse =
  O['AccountingCategoriesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/accounting/categories
export type AccountingCategoriesControllerListQuery = NonNullable<
  O['AccountingCategoriesController_list']['parameters']['query']
>;
export type AccountingCategoriesControllerListResponse =
  O['AccountingCategoriesController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/accounting/categories/{id}
export type AccountingCategoriesControllerUpdatePathParams = NonNullable<
  O['AccountingCategoriesController_update']['parameters']['path']
>;
export type AccountingCategoriesControllerUpdateBody = NonNullable<
  O['AccountingCategoriesController_update']['requestBody']
>['content']['application/json'];
export type AccountingCategoriesControllerUpdateResponse =
  O['AccountingCategoriesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// AccountingEntriesController
// ─────────────────────────────────────────────────────────────
// POST /v1/accounting/entries/{id}/cancel
export type AccountingEntriesControllerCancelPathParams = NonNullable<
  O['AccountingEntriesController_cancel']['parameters']['path']
>;
export type AccountingEntriesControllerCancelBody = NonNullable<
  O['AccountingEntriesController_cancel']['requestBody']
>['content']['application/json'];
export type AccountingEntriesControllerCancelResponse =
  O['AccountingEntriesController_cancel']['responses']['200']['content']['application/json'];

// POST /v1/accounting/entries/{id}/correct
export type AccountingEntriesControllerCorrectPathParams = NonNullable<
  O['AccountingEntriesController_correct']['parameters']['path']
>;
export type AccountingEntriesControllerCorrectBody = NonNullable<
  O['AccountingEntriesController_correct']['requestBody']
>['content']['application/json'];
export type AccountingEntriesControllerCorrectResponse =
  O['AccountingEntriesController_correct']['responses']['201']['content']['application/json'];

// POST /v1/accounting/entries
export type AccountingEntriesControllerCreateBody = NonNullable<
  O['AccountingEntriesController_create']['requestBody']
>['content']['application/json'];
export type AccountingEntriesControllerCreateResponse =
  O['AccountingEntriesController_create']['responses']['201']['content']['application/json'];

// GET /v1/accounting/entries/dashboard
export type AccountingEntriesControllerDashboardQuery = NonNullable<
  O['AccountingEntriesController_dashboard']['parameters']['query']
>;

// GET /v1/accounting/entries/duplicates
export type AccountingEntriesControllerDuplicatesQuery = NonNullable<
  O['AccountingEntriesController_duplicates']['parameters']['query']
>;

// GET /v1/accounting/entries/{id}
export type AccountingEntriesControllerFindByIdPathParams = NonNullable<
  O['AccountingEntriesController_findById']['parameters']['path']
>;
export type AccountingEntriesControllerFindByIdResponse =
  O['AccountingEntriesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/accounting/entries
export type AccountingEntriesControllerListQuery = NonNullable<
  O['AccountingEntriesController_list']['parameters']['query']
>;
export type AccountingEntriesControllerListResponse =
  O['AccountingEntriesController_list']['responses']['200']['content']['application/json'];

// POST /v1/accounting/entries/{id}/validate
export type AccountingEntriesControllerValidatePathParams = NonNullable<
  O['AccountingEntriesController_validate']['parameters']['path']
>;
export type AccountingEntriesControllerValidateResponse =
  O['AccountingEntriesController_validate']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// AccountingPeriodsController
// ─────────────────────────────────────────────────────────────
// POST /v1/accounting/periods/{id}/close
export type AccountingPeriodsControllerClosePathParams = NonNullable<
  O['AccountingPeriodsController_close']['parameters']['path']
>;
export type AccountingPeriodsControllerCloseResponse =
  O['AccountingPeriodsController_close']['responses']['200']['content']['application/json'];

// POST /v1/accounting/periods
export type AccountingPeriodsControllerCreateBody = NonNullable<
  O['AccountingPeriodsController_create']['requestBody']
>['content']['application/json'];
export type AccountingPeriodsControllerCreateResponse =
  O['AccountingPeriodsController_create']['responses']['201']['content']['application/json'];

// GET /v1/accounting/periods/{id}
export type AccountingPeriodsControllerFindByIdPathParams = NonNullable<
  O['AccountingPeriodsController_findById']['parameters']['path']
>;
export type AccountingPeriodsControllerFindByIdResponse =
  O['AccountingPeriodsController_findById']['responses']['200']['content']['application/json'];

// GET /v1/accounting/periods
export type AccountingPeriodsControllerListQuery = NonNullable<
  O['AccountingPeriodsController_list']['parameters']['query']
>;
export type AccountingPeriodsControllerListResponse =
  O['AccountingPeriodsController_list']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// AttributesController
// ─────────────────────────────────────────────────────────────
// POST /v1/marketplace/attribute-definitions
export type AttributesControllerCreateDefinitionBody = NonNullable<
  O['AttributesController_createDefinition']['requestBody']
>['content']['application/json'];
export type AttributesControllerCreateDefinitionResponse =
  O['AttributesController_createDefinition']['responses']['201']['content']['application/json'];

// DELETE /v1/marketplace/catalog-items/{itemId}/attributes/{definitionId}
export type AttributesControllerDeleteValuePathParams = NonNullable<
  O['AttributesController_deleteValue']['parameters']['path']
>;

// GET /v1/marketplace/attribute-definitions/{id}
export type AttributesControllerFindDefinitionByIdPathParams = NonNullable<
  O['AttributesController_findDefinitionById']['parameters']['path']
>;
export type AttributesControllerFindDefinitionByIdResponse =
  O['AttributesController_findDefinitionById']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/attribute-definitions
export type AttributesControllerListDefinitionsQuery = NonNullable<
  O['AttributesController_listDefinitions']['parameters']['query']
>;
export type AttributesControllerListDefinitionsResponse =
  O['AttributesController_listDefinitions']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/catalog-items/{itemId}/attributes
export type AttributesControllerListValuesForItemPathParams = NonNullable<
  O['AttributesController_listValuesForItem']['parameters']['path']
>;
export type AttributesControllerListValuesForItemResponse =
  O['AttributesController_listValuesForItem']['responses']['200']['content']['application/json'];

// DELETE /v1/marketplace/attribute-definitions/{id}
export type AttributesControllerSoftDisableDefinitionPathParams = NonNullable<
  O['AttributesController_softDisableDefinition']['parameters']['path']
>;
export type AttributesControllerSoftDisableDefinitionResponse =
  O['AttributesController_softDisableDefinition']['responses']['200']['content']['application/json'];

// PATCH /v1/marketplace/attribute-definitions/{id}
export type AttributesControllerUpdateDefinitionPathParams = NonNullable<
  O['AttributesController_updateDefinition']['parameters']['path']
>;
export type AttributesControllerUpdateDefinitionBody = NonNullable<
  O['AttributesController_updateDefinition']['requestBody']
>['content']['application/json'];
export type AttributesControllerUpdateDefinitionResponse =
  O['AttributesController_updateDefinition']['responses']['200']['content']['application/json'];

// PUT /v1/marketplace/catalog-items/{itemId}/attributes/{definitionId}
export type AttributesControllerUpsertValuePathParams = NonNullable<
  O['AttributesController_upsertValue']['parameters']['path']
>;
export type AttributesControllerUpsertValueBody = NonNullable<
  O['AttributesController_upsertValue']['requestBody']
>['content']['application/json'];
export type AttributesControllerUpsertValueResponse =
  O['AttributesController_upsertValue']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// AuthController
// ─────────────────────────────────────────────────────────────
// POST /v1/auth/login/{slug}
export type AuthControllerLoginByOrgEndpointPathParams = NonNullable<
  O['AuthController_loginByOrgEndpoint']['parameters']['path']
>;
export type AuthControllerLoginByOrgEndpointBody = NonNullable<
  O['AuthController_loginByOrgEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerLoginByOrgEndpointResponse =
  O['AuthController_loginByOrgEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/login
export type AuthControllerLoginEndpointBody = NonNullable<
  O['AuthController_loginEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerLoginEndpointResponse =
  O['AuthController_loginEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/logout
export type AuthControllerLogoutEndpointBody = NonNullable<
  O['AuthController_logoutEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerLogoutEndpointResponse =
  O['AuthController_logoutEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/mfa/challenge
export type AuthControllerMfaChallengeEndpointBody = NonNullable<
  O['AuthController_mfaChallengeEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerMfaChallengeEndpointResponse =
  O['AuthController_mfaChallengeEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/password-reset/confirm
export type AuthControllerPasswordResetConfirmEndpointBody = NonNullable<
  O['AuthController_passwordResetConfirmEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerPasswordResetConfirmEndpointResponse =
  O['AuthController_passwordResetConfirmEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/password-reset/request
export type AuthControllerPasswordResetRequestEndpointBody = NonNullable<
  O['AuthController_passwordResetRequestEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerPasswordResetRequestEndpointResponse =
  O['AuthController_passwordResetRequestEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/password-reset/resend-code
export type AuthControllerPasswordResetResendEndpointBody = NonNullable<
  O['AuthController_passwordResetResendEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerPasswordResetResendEndpointResponse =
  O['AuthController_passwordResetResendEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/password-reset/verify-code
export type AuthControllerPasswordResetVerifyCodeEndpointBody = NonNullable<
  O['AuthController_passwordResetVerifyCodeEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerPasswordResetVerifyCodeEndpointResponse =
  O['AuthController_passwordResetVerifyCodeEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/refresh
export type AuthControllerRefreshEndpointResponse =
  O['AuthController_refreshEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/register
export type AuthControllerRegisterEndpointBody = NonNullable<
  O['AuthController_registerEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerRegisterEndpointResponse =
  O['AuthController_registerEndpoint']['responses']['201']['content']['application/json'];

// POST /v1/auth/register/{slug}
export type AuthControllerRegisterForOrgEndpointPathParams = NonNullable<
  O['AuthController_registerForOrgEndpoint']['parameters']['path']
>;
export type AuthControllerRegisterForOrgEndpointBody = NonNullable<
  O['AuthController_registerForOrgEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerRegisterForOrgEndpointResponse =
  O['AuthController_registerForOrgEndpoint']['responses']['201']['content']['application/json'];

// POST /v1/auth/verify-contact
export type AuthControllerVerifyContactEndpointBody = NonNullable<
  O['AuthController_verifyContactEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerVerifyContactEndpointResponse =
  O['AuthController_verifyContactEndpoint']['responses']['200']['content']['application/json'];

// POST /v1/auth/verify-contact/resend
export type AuthControllerVerifyContactResendEndpointBody = NonNullable<
  O['AuthController_verifyContactResendEndpoint']['requestBody']
>['content']['application/json'];
export type AuthControllerVerifyContactResendEndpointResponse =
  O['AuthController_verifyContactResendEndpoint']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// BusinessPartiesController
// ─────────────────────────────────────────────────────────────
// DELETE /v1/accounting/business-parties/{id}
export type BusinessPartiesControllerArchivePathParams = NonNullable<
  O['BusinessPartiesController_archive']['parameters']['path']
>;

// POST /v1/accounting/business-parties
export type BusinessPartiesControllerCreateBody = NonNullable<
  O['BusinessPartiesController_create']['requestBody']
>['content']['application/json'];
export type BusinessPartiesControllerCreateResponse =
  O['BusinessPartiesController_create']['responses']['201']['content']['application/json'];

// GET /v1/accounting/business-parties/{id}
export type BusinessPartiesControllerFindByIdPathParams = NonNullable<
  O['BusinessPartiesController_findById']['parameters']['path']
>;
export type BusinessPartiesControllerFindByIdResponse =
  O['BusinessPartiesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/accounting/business-parties
export type BusinessPartiesControllerListQuery = NonNullable<
  O['BusinessPartiesController_list']['parameters']['query']
>;
export type BusinessPartiesControllerListResponse =
  O['BusinessPartiesController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/accounting/business-parties/{id}
export type BusinessPartiesControllerUpdatePathParams = NonNullable<
  O['BusinessPartiesController_update']['parameters']['path']
>;
export type BusinessPartiesControllerUpdateBody = NonNullable<
  O['BusinessPartiesController_update']['requestBody']
>['content']['application/json'];
export type BusinessPartiesControllerUpdateResponse =
  O['BusinessPartiesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// CatalogItemsController
// ─────────────────────────────────────────────────────────────
// POST /v1/marketplace/catalog-items
export type CatalogItemsControllerCreateBody = NonNullable<
  O['CatalogItemsController_create']['requestBody']
>['content']['application/json'];
export type CatalogItemsControllerCreateResponse =
  O['CatalogItemsController_create']['responses']['201']['content']['application/json'];

// GET /v1/marketplace/catalog-items/{id}
export type CatalogItemsControllerFindByIdPathParams = NonNullable<
  O['CatalogItemsController_findById']['parameters']['path']
>;
export type CatalogItemsControllerFindByIdResponse =
  O['CatalogItemsController_findById']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/{slug}/catalog-items/{itemSlug}
export type CatalogItemsControllerFindPublicBySlugAndIdPathParams = NonNullable<
  O['CatalogItemsController_findPublicBySlugAndId']['parameters']['path']
>;
export type CatalogItemsControllerFindPublicBySlugAndIdResponse =
  O['CatalogItemsController_findPublicBySlugAndId']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/catalog-items
export type CatalogItemsControllerListQuery = NonNullable<
  O['CatalogItemsController_list']['parameters']['query']
>;
export type CatalogItemsControllerListResponse =
  O['CatalogItemsController_list']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/{slug}/catalog-items
export type CatalogItemsControllerListPublicBySlugQuery = NonNullable<
  O['CatalogItemsController_listPublicBySlug']['parameters']['query']
>;
export type CatalogItemsControllerListPublicBySlugPathParams = NonNullable<
  O['CatalogItemsController_listPublicBySlug']['parameters']['path']
>;
export type CatalogItemsControllerListPublicBySlugResponse =
  O['CatalogItemsController_listPublicBySlug']['responses']['200']['content']['application/json'];

// DELETE /v1/marketplace/catalog-items/{id}
export type CatalogItemsControllerSoftDisablePathParams = NonNullable<
  O['CatalogItemsController_softDisable']['parameters']['path']
>;

// PATCH /v1/marketplace/catalog-items/{id}
export type CatalogItemsControllerUpdatePathParams = NonNullable<
  O['CatalogItemsController_update']['parameters']['path']
>;
export type CatalogItemsControllerUpdateBody = NonNullable<
  O['CatalogItemsController_update']['requestBody']
>['content']['application/json'];
export type CatalogItemsControllerUpdateResponse =
  O['CatalogItemsController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// CategoriesController
// ─────────────────────────────────────────────────────────────
// POST /v1/marketplace/categories
export type CategoriesControllerCreateBody = NonNullable<
  O['CategoriesController_create']['requestBody']
>['content']['application/json'];
export type CategoriesControllerCreateResponse =
  O['CategoriesController_create']['responses']['201']['content']['application/json'];

// GET /v1/marketplace/categories/{id}
export type CategoriesControllerFindByIdPathParams = NonNullable<
  O['CategoriesController_findById']['parameters']['path']
>;
export type CategoriesControllerFindByIdResponse =
  O['CategoriesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/categories/tree
export type CategoriesControllerFindTreeQuery = NonNullable<
  O['CategoriesController_findTree']['parameters']['query']
>;
export type CategoriesControllerFindTreeResponse =
  O['CategoriesController_findTree']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/categories
export type CategoriesControllerListQuery = NonNullable<
  O['CategoriesController_list']['parameters']['query']
>;
export type CategoriesControllerListResponse =
  O['CategoriesController_list']['responses']['200']['content']['application/json'];

// DELETE /v1/marketplace/categories/{id}
export type CategoriesControllerSoftDisablePathParams = NonNullable<
  O['CategoriesController_softDisable']['parameters']['path']
>;
export type CategoriesControllerSoftDisableResponse =
  O['CategoriesController_softDisable']['responses']['200']['content']['application/json'];

// PATCH /v1/marketplace/categories/{id}
export type CategoriesControllerUpdatePathParams = NonNullable<
  O['CategoriesController_update']['parameters']['path']
>;
export type CategoriesControllerUpdateBody = NonNullable<
  O['CategoriesController_update']['requestBody']
>['content']['application/json'];
export type CategoriesControllerUpdateResponse =
  O['CategoriesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// CountriesController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/countries
export type CountriesControllerCreateBody = NonNullable<
  O['CountriesController_create']['requestBody']
>['content']['application/json'];
export type CountriesControllerCreateResponse =
  O['CountriesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/reference/countries/{code}
export type CountriesControllerDeletePathParams = NonNullable<
  O['CountriesController_delete']['parameters']['path']
>;

// GET /v1/reference/countries/{code}
export type CountriesControllerFindByCodePathParams = NonNullable<
  O['CountriesController_findByCode']['parameters']['path']
>;
export type CountriesControllerFindByCodeResponse =
  O['CountriesController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/reference/countries
export type CountriesControllerListQuery = NonNullable<
  O['CountriesController_list']['parameters']['query']
>;
export type CountriesControllerListResponse =
  O['CountriesController_list']['responses']['200']['content']['application/json'];

// GET /v1/reference/countries/cemac
export type CountriesControllerListCemacResponse =
  O['CountriesController_listCemac']['responses']['200']['content']['application/json'];

// GET /v1/reference/countries/enabled
export type CountriesControllerListEnabledResponse =
  O['CountriesController_listEnabled']['responses']['200']['content']['application/json'];

// PATCH /v1/reference/countries/{code}
export type CountriesControllerUpdatePathParams = NonNullable<
  O['CountriesController_update']['parameters']['path']
>;
export type CountriesControllerUpdateBody = NonNullable<
  O['CountriesController_update']['requestBody']
>['content']['application/json'];
export type CountriesControllerUpdateResponse =
  O['CountriesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// CurrenciesController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/currencies
export type CurrenciesControllerCreateBody = NonNullable<
  O['CurrenciesController_create']['requestBody']
>['content']['application/json'];
export type CurrenciesControllerCreateResponse =
  O['CurrenciesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/reference/currencies/{code}
export type CurrenciesControllerDeletePathParams = NonNullable<
  O['CurrenciesController_delete']['parameters']['path']
>;

// GET /v1/reference/currencies/{code}
export type CurrenciesControllerFindByCodePathParams = NonNullable<
  O['CurrenciesController_findByCode']['parameters']['path']
>;
export type CurrenciesControllerFindByCodeResponse =
  O['CurrenciesController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/reference/currencies
export type CurrenciesControllerListQuery = NonNullable<
  O['CurrenciesController_list']['parameters']['query']
>;
export type CurrenciesControllerListResponse =
  O['CurrenciesController_list']['responses']['200']['content']['application/json'];

// GET /v1/reference/currencies/enabled
export type CurrenciesControllerListEnabledResponse =
  O['CurrenciesController_listEnabled']['responses']['200']['content']['application/json'];

// PATCH /v1/reference/currencies/{code}
export type CurrenciesControllerUpdatePathParams = NonNullable<
  O['CurrenciesController_update']['parameters']['path']
>;
export type CurrenciesControllerUpdateBody = NonNullable<
  O['CurrenciesController_update']['requestBody']
>['content']['application/json'];
export type CurrenciesControllerUpdateResponse =
  O['CurrenciesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// DevicesController
// ─────────────────────────────────────────────────────────────
// POST /v1/me/devices/{id}/heartbeat
export type DevicesControllerHeartbeatPathParams = NonNullable<
  O['DevicesController_heartbeat']['parameters']['path']
>;
export type DevicesControllerHeartbeatBody = NonNullable<
  O['DevicesController_heartbeat']['requestBody']
>['content']['application/json'];
export type DevicesControllerHeartbeatResponse =
  O['DevicesController_heartbeat']['responses']['200']['content']['application/json'];

// GET /v1/me/devices
export type DevicesControllerListQuery = NonNullable<
  O['DevicesController_list']['parameters']['query']
>;
export type DevicesControllerListResponse =
  O['DevicesController_list']['responses']['200']['content']['application/json'];

// POST /v1/me/devices
export type DevicesControllerRegisterBody = NonNullable<
  O['DevicesController_register']['requestBody']
>['content']['application/json'];
export type DevicesControllerRegisterResponse =
  O['DevicesController_register']['responses']['201']['content']['application/json'];

// DELETE /v1/me/devices/{id}
export type DevicesControllerRevokePathParams = NonNullable<
  O['DevicesController_revoke']['parameters']['path']
>;
export type DevicesControllerRevokeBody = NonNullable<
  O['DevicesController_revoke']['requestBody']
>['content']['application/json'];
export type DevicesControllerRevokeResponse =
  O['DevicesController_revoke']['responses']['200']['content']['application/json'];

// DELETE /v1/me/devices
export type DevicesControllerRevokeAllExceptCurrentBody = NonNullable<
  O['DevicesController_revokeAllExceptCurrent']['requestBody']
>['content']['application/json'];
export type DevicesControllerRevokeAllExceptCurrentResponse =
  O['DevicesController_revokeAllExceptCurrent']['responses']['200']['content']['application/json'];

// PATCH /v1/me/devices/{id}
export type DevicesControllerUpdatePathParams = NonNullable<
  O['DevicesController_update']['parameters']['path']
>;
export type DevicesControllerUpdateBody = NonNullable<
  O['DevicesController_update']['requestBody']
>['content']['application/json'];
export type DevicesControllerUpdateResponse =
  O['DevicesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// DocumentSequencesController
// ─────────────────────────────────────────────────────────────
// GET /v1/accounting/document-sequences/peek
export type DocumentSequencesControllerPeekQuery = NonNullable<
  O['DocumentSequencesController_peek']['parameters']['query']
>;
export type DocumentSequencesControllerPeekResponse =
  O['DocumentSequencesController_peek']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// ExchangeRatesController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/exchange-rates/convert
export type ExchangeRatesControllerConvertBody = NonNullable<
  O['ExchangeRatesController_convert']['requestBody']
>['content']['application/json'];
export type ExchangeRatesControllerConvertResponse =
  O['ExchangeRatesController_convert']['responses']['200']['content']['application/json'];

// GET /v1/reference/exchange-rates/rate
export type ExchangeRatesControllerGetRateQuery = NonNullable<
  O['ExchangeRatesController_getRate']['parameters']['query']
>;
export type ExchangeRatesControllerGetRateResponse =
  O['ExchangeRatesController_getRate']['responses']['200']['content']['application/json'];

// GET /v1/reference/exchange-rates
export type ExchangeRatesControllerListQuery = NonNullable<
  O['ExchangeRatesController_list']['parameters']['query']
>;
export type ExchangeRatesControllerListResponse =
  O['ExchangeRatesController_list']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// FiscalYearsController
// ─────────────────────────────────────────────────────────────
// POST /v1/organizations/{organizationId}/fiscal-years/{fiscalYearId}/close
export type FiscalYearsControllerClosePathParams = NonNullable<
  O['FiscalYearsController_close']['parameters']['path']
>;
export type FiscalYearsControllerCloseBody = NonNullable<
  O['FiscalYearsController_close']['requestBody']
>['content']['application/json'];
export type FiscalYearsControllerCloseResponse =
  O['FiscalYearsController_close']['responses']['200']['content']['application/json'];

// GET /v1/organizations/{organizationId}/fiscal-years
export type FiscalYearsControllerListQuery = NonNullable<
  O['FiscalYearsController_list']['parameters']['query']
>;
export type FiscalYearsControllerListPathParams = NonNullable<
  O['FiscalYearsController_list']['parameters']['path']
>;
export type FiscalYearsControllerListResponse =
  O['FiscalYearsController_list']['responses']['200']['content']['application/json'];

// POST /v1/organizations/{organizationId}/fiscal-years
export type FiscalYearsControllerOpenPathParams = NonNullable<
  O['FiscalYearsController_open']['parameters']['path']
>;
export type FiscalYearsControllerOpenBody = NonNullable<
  O['FiscalYearsController_open']['requestBody']
>['content']['application/json'];
export type FiscalYearsControllerOpenResponse =
  O['FiscalYearsController_open']['responses']['201']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// IdentifierSchemesController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/identifier-schemes
export type IdentifierSchemesControllerCreateBody = NonNullable<
  O['IdentifierSchemesController_create']['requestBody']
>['content']['application/json'];
export type IdentifierSchemesControllerCreateResponse =
  O['IdentifierSchemesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/reference/identifier-schemes/{code}
export type IdentifierSchemesControllerDeletePathParams = NonNullable<
  O['IdentifierSchemesController_delete']['parameters']['path']
>;

// GET /v1/reference/identifier-schemes/{code}
export type IdentifierSchemesControllerFindByCodePathParams = NonNullable<
  O['IdentifierSchemesController_findByCode']['parameters']['path']
>;
export type IdentifierSchemesControllerFindByCodeResponse =
  O['IdentifierSchemesController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/reference/identifier-schemes
export type IdentifierSchemesControllerListQuery = NonNullable<
  O['IdentifierSchemesController_list']['parameters']['query']
>;
export type IdentifierSchemesControllerListResponse =
  O['IdentifierSchemesController_list']['responses']['200']['content']['application/json'];

// GET /v1/reference/identifier-schemes/country/{countryCode}
export type IdentifierSchemesControllerListByCountryPathParams = NonNullable<
  O['IdentifierSchemesController_listByCountry']['parameters']['path']
>;
export type IdentifierSchemesControllerListByCountryResponse =
  O['IdentifierSchemesController_listByCountry']['responses']['200']['content']['application/json'];

// PATCH /v1/reference/identifier-schemes/{code}
export type IdentifierSchemesControllerUpdatePathParams = NonNullable<
  O['IdentifierSchemesController_update']['parameters']['path']
>;
export type IdentifierSchemesControllerUpdateBody = NonNullable<
  O['IdentifierSchemesController_update']['requestBody']
>['content']['application/json'];
export type IdentifierSchemesControllerUpdateResponse =
  O['IdentifierSchemesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// ImagesController
// ─────────────────────────────────────────────────────────────
// POST /v1/marketplace/catalog-items/{itemId}/images
export type ImagesControllerCreatePathParams = NonNullable<
  O['ImagesController_create']['parameters']['path']
>;
export type ImagesControllerCreateBody = NonNullable<
  O['ImagesController_create']['requestBody']
>['content']['application/json'];
export type ImagesControllerCreateResponse =
  O['ImagesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/marketplace/catalog-items/{itemId}/images/{id}
export type ImagesControllerDeletePathParams = NonNullable<
  O['ImagesController_delete']['parameters']['path']
>;

// GET /v1/marketplace/catalog-items/{itemId}/images/{id}
export type ImagesControllerFindByIdPathParams = NonNullable<
  O['ImagesController_findById']['parameters']['path']
>;
export type ImagesControllerFindByIdResponse =
  O['ImagesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/catalog-items/{itemId}/images
export type ImagesControllerListForItemPathParams = NonNullable<
  O['ImagesController_listForItem']['parameters']['path']
>;
export type ImagesControllerListForItemResponse =
  O['ImagesController_listForItem']['responses']['200']['content']['application/json'];

// PUT /v1/marketplace/catalog-items/{itemId}/images/reorder
export type ImagesControllerReorderPathParams = NonNullable<
  O['ImagesController_reorder']['parameters']['path']
>;
export type ImagesControllerReorderBody = NonNullable<
  O['ImagesController_reorder']['requestBody']
>['content']['application/json'];
export type ImagesControllerReorderResponse =
  O['ImagesController_reorder']['responses']['200']['content']['application/json'];

// POST /v1/marketplace/catalog-items/{itemId}/images/{id}/primary
export type ImagesControllerSetPrimaryPathParams = NonNullable<
  O['ImagesController_setPrimary']['parameters']['path']
>;
export type ImagesControllerSetPrimaryResponse =
  O['ImagesController_setPrimary']['responses']['200']['content']['application/json'];

// PATCH /v1/marketplace/catalog-items/{itemId}/images/{id}
export type ImagesControllerUpdatePathParams = NonNullable<
  O['ImagesController_update']['parameters']['path']
>;
export type ImagesControllerUpdateBody = NonNullable<
  O['ImagesController_update']['requestBody']
>['content']['application/json'];
export type ImagesControllerUpdateResponse =
  O['ImagesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// InvitationsController
// ─────────────────────────────────────────────────────────────
// POST /v1/organizations/{organizationId}/invitations
export type InvitationsControllerCreatePathParams = NonNullable<
  O['InvitationsController_create']['parameters']['path']
>;
export type InvitationsControllerCreateBody = NonNullable<
  O['InvitationsController_create']['requestBody']
>['content']['application/json'];
export type InvitationsControllerCreateResponse =
  O['InvitationsController_create']['responses']['201']['content']['application/json'];

// GET /v1/organizations/{organizationId}/invitations/{invitationId}
export type InvitationsControllerFindByIdPathParams = NonNullable<
  O['InvitationsController_findById']['parameters']['path']
>;
export type InvitationsControllerFindByIdResponse =
  O['InvitationsController_findById']['responses']['200']['content']['application/json'];

// GET /v1/organizations/{organizationId}/invitations
export type InvitationsControllerListQuery = NonNullable<
  O['InvitationsController_list']['parameters']['query']
>;
export type InvitationsControllerListPathParams = NonNullable<
  O['InvitationsController_list']['parameters']['path']
>;
export type InvitationsControllerListResponse =
  O['InvitationsController_list']['responses']['200']['content']['application/json'];

// DELETE /v1/organizations/{organizationId}/invitations/{invitationId}
export type InvitationsControllerRevokePathParams = NonNullable<
  O['InvitationsController_revoke']['parameters']['path']
>;
export type InvitationsControllerRevokeResponse =
  O['InvitationsController_revoke']['responses']['200']['content']['application/json'];

// PATCH /v1/organizations/{organizationId}/invitations/{invitationId}
export type InvitationsControllerUpdatePathParams = NonNullable<
  O['InvitationsController_update']['parameters']['path']
>;
export type InvitationsControllerUpdateBody = NonNullable<
  O['InvitationsController_update']['requestBody']
>['content']['application/json'];
export type InvitationsControllerUpdateResponse =
  O['InvitationsController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// InvitationsPublicController
// ─────────────────────────────────────────────────────────────
// POST /v1/invitations/{token}/accept
export type InvitationsPublicControllerAcceptPathParams = NonNullable<
  O['InvitationsPublicController_accept']['parameters']['path']
>;
export type InvitationsPublicControllerAcceptResponse =
  O['InvitationsPublicController_accept']['responses']['200']['content']['application/json'];

// GET /v1/invitations/{token}/preview
export type InvitationsPublicControllerPreviewPathParams = NonNullable<
  O['InvitationsPublicController_preview']['parameters']['path']
>;
export type InvitationsPublicControllerPreviewResponse =
  O['InvitationsPublicController_preview']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// LocalesController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/locales
export type LocalesControllerCreateBody = NonNullable<
  O['LocalesController_create']['requestBody']
>['content']['application/json'];
export type LocalesControllerCreateResponse =
  O['LocalesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/reference/locales/{code}
export type LocalesControllerDeletePathParams = NonNullable<
  O['LocalesController_delete']['parameters']['path']
>;

// GET /v1/reference/locales/{code}
export type LocalesControllerFindByCodePathParams = NonNullable<
  O['LocalesController_findByCode']['parameters']['path']
>;
export type LocalesControllerFindByCodeResponse =
  O['LocalesController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/reference/locales
export type LocalesControllerListQuery = NonNullable<
  O['LocalesController_list']['parameters']['query']
>;
export type LocalesControllerListResponse =
  O['LocalesController_list']['responses']['200']['content']['application/json'];

// GET /v1/reference/locales/enabled
export type LocalesControllerListEnabledResponse =
  O['LocalesController_listEnabled']['responses']['200']['content']['application/json'];

// PATCH /v1/reference/locales/{code}
export type LocalesControllerUpdatePathParams = NonNullable<
  O['LocalesController_update']['parameters']['path']
>;
export type LocalesControllerUpdateBody = NonNullable<
  O['LocalesController_update']['requestBody']
>['content']['application/json'];
export type LocalesControllerUpdateResponse =
  O['LocalesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// MeController
// ─────────────────────────────────────────────────────────────
// PATCH /v1/me/password
export type MeControllerChangePasswordEndpointBody = NonNullable<
  O['MeController_changePasswordEndpoint']['requestBody']
>['content']['application/json'];
export type MeControllerChangePasswordEndpointResponse =
  O['MeController_changePasswordEndpoint']['responses']['200']['content']['application/json'];

// GET /v1/me/oauth/identities
export type MeControllerListOAuthIdentitiesQuery = NonNullable<
  O['MeController_listOAuthIdentities']['parameters']['query']
>;
export type MeControllerListOAuthIdentitiesResponse =
  O['MeController_listOAuthIdentities']['responses']['200']['content']['application/json'];

// GET /v1/me/sessions
export type MeControllerListSessionsQuery = NonNullable<
  O['MeController_listSessions']['parameters']['query']
>;
export type MeControllerListSessionsResponse =
  O['MeController_listSessions']['responses']['200']['content']['application/json'];

// GET /v1/me/permissions
export type MeControllerMyPermissionsQuery = NonNullable<
  O['MeController_myPermissions']['parameters']['query']
>;
export type MeControllerMyPermissionsResponse =
  O['MeController_myPermissions']['responses']['200']['content']['application/json'];

// POST /v1/me/oauth/{provider}/authorize
export type MeControllerOauthAuthorizeJsonPathParams = NonNullable<
  O['MeController_oauthAuthorizeJson']['parameters']['path']
>;
export type MeControllerOauthAuthorizeJsonResponse =
  O['MeController_oauthAuthorizeJson']['responses']['200']['content']['application/json'];

// GET /v1/me
export type MeControllerProfileResponse =
  O['MeController_profile']['responses']['200']['content']['application/json'];

// DELETE /v1/me/sessions
export type MeControllerRevokeAllOtherSessionsBody = NonNullable<
  O['MeController_revokeAllOtherSessions']['requestBody']
>['content']['application/json'];
export type MeControllerRevokeAllOtherSessionsResponse =
  O['MeController_revokeAllOtherSessions']['responses']['200']['content']['application/json'];

// DELETE /v1/me/sessions/{id}
export type MeControllerRevokeSessionPathParams = NonNullable<
  O['MeController_revokeSession']['parameters']['path']
>;
export type MeControllerRevokeSessionBody = NonNullable<
  O['MeController_revokeSession']['requestBody']
>['content']['application/json'];
export type MeControllerRevokeSessionResponse =
  O['MeController_revokeSession']['responses']['200']['content']['application/json'];

// PATCH /v1/me
export type MeControllerUpdateProfileBody = NonNullable<
  O['MeController_updateProfile']['requestBody']
>['content']['application/json'];
export type MeControllerUpdateProfileResponse =
  O['MeController_updateProfile']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// MfaFactorsController
// ─────────────────────────────────────────────────────────────
// POST /v1/me/mfa/factors/{id}/confirm
export type MfaFactorsControllerConfirmPathParams = NonNullable<
  O['MfaFactorsController_confirm']['parameters']['path']
>;
export type MfaFactorsControllerConfirmBody = NonNullable<
  O['MfaFactorsController_confirm']['requestBody']
>['content']['application/json'];
export type MfaFactorsControllerConfirmResponse =
  O['MfaFactorsController_confirm']['responses']['200']['content']['application/json'];

// POST /v1/me/mfa/factors
export type MfaFactorsControllerEnrollBody = NonNullable<
  O['MfaFactorsController_enroll']['requestBody']
>['content']['application/json'];
export type MfaFactorsControllerEnrollResponse =
  O['MfaFactorsController_enroll']['responses']['201']['content']['application/json'];

// GET /v1/me/mfa/factors
export type MfaFactorsControllerListQuery = NonNullable<
  O['MfaFactorsController_list']['parameters']['query']
>;
export type MfaFactorsControllerListResponse =
  O['MfaFactorsController_list']['responses']['200']['content']['application/json'];

// DELETE /v1/me/mfa/factors/{id}
export type MfaFactorsControllerRevokePathParams = NonNullable<
  O['MfaFactorsController_revoke']['parameters']['path']
>;
export type MfaFactorsControllerRevokeBody = NonNullable<
  O['MfaFactorsController_revoke']['requestBody']
>['content']['application/json'];
export type MfaFactorsControllerRevokeResponse =
  O['MfaFactorsController_revoke']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// MfaRecoveryCodesController
// ─────────────────────────────────────────────────────────────
// GET /v1/me/mfa/recovery-codes
export type MfaRecoveryCodesControllerListResponse =
  O['MfaRecoveryCodesController_list']['responses']['200']['content']['application/json'];

// POST /v1/me/mfa/recovery-codes
export type MfaRecoveryCodesControllerRegenerateBody = NonNullable<
  O['MfaRecoveryCodesController_regenerate']['requestBody']
>['content']['application/json'];
export type MfaRecoveryCodesControllerRegenerateResponse =
  O['MfaRecoveryCodesController_regenerate']['responses']['201']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// MyOrganizationsController
// ─────────────────────────────────────────────────────────────
// GET /v1/me/organizations
export type MyOrganizationsControllerListResponse =
  O['MyOrganizationsController_list']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// OAuthController
// ─────────────────────────────────────────────────────────────
// GET /v1/auth/oauth/{provider}
export type OAuthControllerAuthorizeQuery = NonNullable<
  O['OAuthController_authorize']['parameters']['query']
>;
export type OAuthControllerAuthorizePathParams = NonNullable<
  O['OAuthController_authorize']['parameters']['path']
>;
export type OAuthControllerAuthorizeResponse =
  O['OAuthController_authorize']['responses']['200']['content']['application/json'];

// GET /v1/auth/oauth/{provider}/callback
export type OAuthControllerCallbackQuery = NonNullable<
  O['OAuthController_callback']['parameters']['query']
>;
export type OAuthControllerCallbackPathParams = NonNullable<
  O['OAuthController_callback']['parameters']['path']
>;

// POST /v1/auth/oauth/{provider}/link
export type OAuthControllerLinkPathParams = NonNullable<
  O['OAuthController_link']['parameters']['path']
>;
export type OAuthControllerLinkBody = NonNullable<
  O['OAuthController_link']['requestBody']
>['content']['application/json'];
export type OAuthControllerLinkResponse =
  O['OAuthController_link']['responses']['200']['content']['application/json'];

// DELETE /v1/auth/oauth/{provider}/unlink
export type OAuthControllerUnlinkPathParams = NonNullable<
  O['OAuthController_unlink']['parameters']['path']
>;
export type OAuthControllerUnlinkBody = NonNullable<
  O['OAuthController_unlink']['requestBody']
>['content']['application/json'];
export type OAuthControllerUnlinkResponse =
  O['OAuthController_unlink']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// OrganizationIdentifiersController
// ─────────────────────────────────────────────────────────────
// POST /v1/organizations/{organizationId}/identifiers
export type OrganizationIdentifiersControllerCreatePathParams = NonNullable<
  O['OrganizationIdentifiersController_create']['parameters']['path']
>;
export type OrganizationIdentifiersControllerCreateBody = NonNullable<
  O['OrganizationIdentifiersController_create']['requestBody']
>['content']['application/json'];
export type OrganizationIdentifiersControllerCreateResponse =
  O['OrganizationIdentifiersController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/organizations/{organizationId}/identifiers/{identifierId}
export type OrganizationIdentifiersControllerDeactivatePathParams = NonNullable<
  O['OrganizationIdentifiersController_deactivate']['parameters']['path']
>;
export type OrganizationIdentifiersControllerDeactivateResponse =
  O['OrganizationIdentifiersController_deactivate']['responses']['200']['content']['application/json'];

// GET /v1/organizations/{organizationId}/identifiers
export type OrganizationIdentifiersControllerListQuery = NonNullable<
  O['OrganizationIdentifiersController_list']['parameters']['query']
>;
export type OrganizationIdentifiersControllerListPathParams = NonNullable<
  O['OrganizationIdentifiersController_list']['parameters']['path']
>;
export type OrganizationIdentifiersControllerListResponse =
  O['OrganizationIdentifiersController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/organizations/{organizationId}/identifiers/{identifierId}
export type OrganizationIdentifiersControllerUpdatePathParams = NonNullable<
  O['OrganizationIdentifiersController_update']['parameters']['path']
>;
export type OrganizationIdentifiersControllerUpdateBody = NonNullable<
  O['OrganizationIdentifiersController_update']['requestBody']
>['content']['application/json'];
export type OrganizationIdentifiersControllerUpdateResponse =
  O['OrganizationIdentifiersController_update']['responses']['200']['content']['application/json'];

// POST /v1/organizations/{organizationId}/identifiers/{identifierId}/verify
export type OrganizationIdentifiersControllerVerifyPathParams = NonNullable<
  O['OrganizationIdentifiersController_verify']['parameters']['path']
>;
export type OrganizationIdentifiersControllerVerifyBody = NonNullable<
  O['OrganizationIdentifiersController_verify']['requestBody']
>['content']['application/json'];
export type OrganizationIdentifiersControllerVerifyResponse =
  O['OrganizationIdentifiersController_verify']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// OrganizationMembershipsController
// ─────────────────────────────────────────────────────────────
// GET /v1/organizations/{organizationId}/memberships
export type OrganizationMembershipsControllerListQuery = NonNullable<
  O['OrganizationMembershipsController_list']['parameters']['query']
>;
export type OrganizationMembershipsControllerListPathParams = NonNullable<
  O['OrganizationMembershipsController_list']['parameters']['path']
>;
export type OrganizationMembershipsControllerListResponse =
  O['OrganizationMembershipsController_list']['responses']['200']['content']['application/json'];

// DELETE /v1/organizations/{organizationId}/memberships/{membershipId}
export type OrganizationMembershipsControllerRevokePathParams = NonNullable<
  O['OrganizationMembershipsController_revoke']['parameters']['path']
>;
export type OrganizationMembershipsControllerRevokeResponse =
  O['OrganizationMembershipsController_revoke']['responses']['200']['content']['application/json'];

// PATCH /v1/organizations/{organizationId}/memberships/{membershipId}
export type OrganizationMembershipsControllerUpdateStatusPathParams = NonNullable<
  O['OrganizationMembershipsController_updateStatus']['parameters']['path']
>;
export type OrganizationMembershipsControllerUpdateStatusBody = NonNullable<
  O['OrganizationMembershipsController_updateStatus']['requestBody']
>['content']['application/json'];
export type OrganizationMembershipsControllerUpdateStatusResponse =
  O['OrganizationMembershipsController_updateStatus']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// OrganizationsController
// ─────────────────────────────────────────────────────────────
// POST /v1/organizations
export type OrganizationsControllerCreateBody = NonNullable<
  O['OrganizationsController_create']['requestBody']
>['content']['application/json'];
export type OrganizationsControllerCreateResponse =
  O['OrganizationsController_create']['responses']['201']['content']['application/json'];

// GET /v1/organizations/{organizationId}
export type OrganizationsControllerFindByIdPathParams = NonNullable<
  O['OrganizationsController_findById']['parameters']['path']
>;
export type OrganizationsControllerFindByIdResponse =
  O['OrganizationsController_findById']['responses']['200']['content']['application/json'];

// GET /v1/organizations/marketplace/{slug}
export type OrganizationsControllerFindPublicBySlugQuery = NonNullable<
  O['OrganizationsController_findPublicBySlug']['parameters']['query']
>;
export type OrganizationsControllerFindPublicBySlugPathParams = NonNullable<
  O['OrganizationsController_findPublicBySlug']['parameters']['path']
>;
export type OrganizationsControllerFindPublicBySlugResponse =
  O['OrganizationsController_findPublicBySlug']['responses']['200']['content']['application/json'];

// GET /v1/organizations/marketplace/{slug}/lookup
export type OrganizationsControllerFindPublicBySlugForLookupPathParams = NonNullable<
  O['OrganizationsController_findPublicBySlugForLookup']['parameters']['path']
>;
export type OrganizationsControllerFindPublicBySlugForLookupResponse =
  O['OrganizationsController_findPublicBySlugForLookup']['responses']['200']['content']['application/json'];

// GET /v1/organizations/marketplace
export type OrganizationsControllerListPublicQuery = NonNullable<
  O['OrganizationsController_listPublic']['parameters']['query']
>;
export type OrganizationsControllerListPublicResponse =
  O['OrganizationsController_listPublic']['responses']['200']['content']['application/json'];

// POST /v1/organizations/{organizationId}/publish
export type OrganizationsControllerPublishMarketplacePathParams = NonNullable<
  O['OrganizationsController_publishMarketplace']['parameters']['path']
>;
export type OrganizationsControllerPublishMarketplaceBody = NonNullable<
  O['OrganizationsController_publishMarketplace']['requestBody']
>['content']['application/json'];
export type OrganizationsControllerPublishMarketplaceResponse =
  O['OrganizationsController_publishMarketplace']['responses']['200']['content']['application/json'];

// DELETE /v1/organizations/{organizationId}
export type OrganizationsControllerSoftClosePathParams = NonNullable<
  O['OrganizationsController_softClose']['parameters']['path']
>;
export type OrganizationsControllerSoftCloseBody = NonNullable<
  O['OrganizationsController_softClose']['requestBody']
>['content']['application/json'];
export type OrganizationsControllerSoftCloseResponse =
  O['OrganizationsController_softClose']['responses']['200']['content']['application/json'];

// POST /v1/organizations/{organizationId}/unpublish
export type OrganizationsControllerUnpublishMarketplacePathParams = NonNullable<
  O['OrganizationsController_unpublishMarketplace']['parameters']['path']
>;
export type OrganizationsControllerUnpublishMarketplaceBody = NonNullable<
  O['OrganizationsController_unpublishMarketplace']['requestBody']
>['content']['application/json'];
export type OrganizationsControllerUnpublishMarketplaceResponse =
  O['OrganizationsController_unpublishMarketplace']['responses']['200']['content']['application/json'];

// PATCH /v1/organizations/{organizationId}
export type OrganizationsControllerUpdatePathParams = NonNullable<
  O['OrganizationsController_update']['parameters']['path']
>;
export type OrganizationsControllerUpdateBody = NonNullable<
  O['OrganizationsController_update']['requestBody']
>['content']['application/json'];
export type OrganizationsControllerUpdateResponse =
  O['OrganizationsController_update']['responses']['200']['content']['application/json'];

// PATCH /v1/organizations/{organizationId}/branding
export type OrganizationsControllerUpdateBrandingPathParams = NonNullable<
  O['OrganizationsController_updateBranding']['parameters']['path']
>;
export type OrganizationsControllerUpdateBrandingBody = NonNullable<
  O['OrganizationsController_updateBranding']['requestBody']
>['content']['application/json'];
export type OrganizationsControllerUpdateBrandingResponse =
  O['OrganizationsController_updateBranding']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// OrganizationVerificationsController
// ─────────────────────────────────────────────────────────────
// POST /v1/organizations/{organizationId}/verifications
export type OrganizationVerificationsControllerCreatePathParams = NonNullable<
  O['OrganizationVerificationsController_create']['parameters']['path']
>;
export type OrganizationVerificationsControllerCreateBody = NonNullable<
  O['OrganizationVerificationsController_create']['requestBody']
>['content']['application/json'];
export type OrganizationVerificationsControllerCreateResponse =
  O['OrganizationVerificationsController_create']['responses']['201']['content']['application/json'];

// GET /v1/organizations/{organizationId}/verifications/latest/{checkType}
export type OrganizationVerificationsControllerFindLatestByTypePathParams = NonNullable<
  O['OrganizationVerificationsController_findLatestByType']['parameters']['path']
>;
export type OrganizationVerificationsControllerFindLatestByTypeResponse =
  O['OrganizationVerificationsController_findLatestByType']['responses']['200']['content']['application/json'];

// GET /v1/organizations/{organizationId}/verifications
export type OrganizationVerificationsControllerListQuery = NonNullable<
  O['OrganizationVerificationsController_list']['parameters']['query']
>;
export type OrganizationVerificationsControllerListPathParams = NonNullable<
  O['OrganizationVerificationsController_list']['parameters']['path']
>;
export type OrganizationVerificationsControllerListResponse =
  O['OrganizationVerificationsController_list']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// PermissionsController
// ─────────────────────────────────────────────────────────────
// GET /v1/access/permissions/catalog
export type PermissionsControllerCatalogResponse =
  O['PermissionsController_catalog']['responses']['200']['content']['application/json'];

// POST /v1/access/permissions
export type PermissionsControllerCreateBody = NonNullable<
  O['PermissionsController_create']['requestBody']
>['content']['application/json'];
export type PermissionsControllerCreateResponse =
  O['PermissionsController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/access/permissions/{code}
export type PermissionsControllerDeletePathParams = NonNullable<
  O['PermissionsController_delete']['parameters']['path']
>;

// GET /v1/access/permissions/{code}
export type PermissionsControllerFindByCodePathParams = NonNullable<
  O['PermissionsController_findByCode']['parameters']['path']
>;
export type PermissionsControllerFindByCodeResponse =
  O['PermissionsController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/access/permissions
export type PermissionsControllerListQuery = NonNullable<
  O['PermissionsController_list']['parameters']['query']
>;
export type PermissionsControllerListResponse =
  O['PermissionsController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/access/permissions/{code}
export type PermissionsControllerUpdatePathParams = NonNullable<
  O['PermissionsController_update']['parameters']['path']
>;
export type PermissionsControllerUpdateBody = NonNullable<
  O['PermissionsController_update']['requestBody']
>['content']['application/json'];
export type PermissionsControllerUpdateResponse =
  O['PermissionsController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// PlatformOrganizationsController
// ─────────────────────────────────────────────────────────────
// POST /v1/platform/organizations/{id}/marketplace/unpublish
export type PlatformOrganizationsControllerForceUnpublishPathParams = NonNullable<
  O['PlatformOrganizationsController_forceUnpublish']['parameters']['path']
>;
export type PlatformOrganizationsControllerForceUnpublishBody = NonNullable<
  O['PlatformOrganizationsController_forceUnpublish']['requestBody']
>['content']['application/json'];
export type PlatformOrganizationsControllerForceUnpublishResponse =
  O['PlatformOrganizationsController_forceUnpublish']['responses']['200']['content']['application/json'];

// GET /v1/platform/organizations
export type PlatformOrganizationsControllerListQuery = NonNullable<
  O['PlatformOrganizationsController_list']['parameters']['query']
>;
export type PlatformOrganizationsControllerListResponse =
  O['PlatformOrganizationsController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/platform/organizations/{id}/marketplace/feature
export type PlatformOrganizationsControllerUpdateFeaturePathParams = NonNullable<
  O['PlatformOrganizationsController_updateFeature']['parameters']['path']
>;
export type PlatformOrganizationsControllerUpdateFeatureBody = NonNullable<
  O['PlatformOrganizationsController_updateFeature']['requestBody']
>['content']['application/json'];
export type PlatformOrganizationsControllerUpdateFeatureResponse =
  O['PlatformOrganizationsController_updateFeature']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// PlatformRoleAssignmentsController
// ─────────────────────────────────────────────────────────────
// POST /v1/access/platform-roles
export type PlatformRoleAssignmentsControllerCreateBody = NonNullable<
  O['PlatformRoleAssignmentsController_create']['requestBody']
>['content']['application/json'];
export type PlatformRoleAssignmentsControllerCreateResponse =
  O['PlatformRoleAssignmentsController_create']['responses']['201']['content']['application/json'];

// GET /v1/access/platform-roles/{id}
export type PlatformRoleAssignmentsControllerFindByIdPathParams = NonNullable<
  O['PlatformRoleAssignmentsController_findById']['parameters']['path']
>;
export type PlatformRoleAssignmentsControllerFindByIdResponse =
  O['PlatformRoleAssignmentsController_findById']['responses']['200']['content']['application/json'];

// GET /v1/access/platform-roles
export type PlatformRoleAssignmentsControllerListQuery = NonNullable<
  O['PlatformRoleAssignmentsController_list']['parameters']['query']
>;
export type PlatformRoleAssignmentsControllerListResponse =
  O['PlatformRoleAssignmentsController_list']['responses']['200']['content']['application/json'];

// DELETE /v1/access/platform-roles/{id}
export type PlatformRoleAssignmentsControllerRevokePathParams = NonNullable<
  O['PlatformRoleAssignmentsController_revoke']['parameters']['path']
>;
export type PlatformRoleAssignmentsControllerRevokeBody = NonNullable<
  O['PlatformRoleAssignmentsController_revoke']['requestBody']
>['content']['application/json'];
export type PlatformRoleAssignmentsControllerRevokeResponse =
  O['PlatformRoleAssignmentsController_revoke']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// PlatformUsersController
// ─────────────────────────────────────────────────────────────
// POST /v1/platform/users/{id}/anonymize
export type PlatformUsersControllerAnonymizePathParams = NonNullable<
  O['PlatformUsersController_anonymize']['parameters']['path']
>;
export type PlatformUsersControllerAnonymizeBody = NonNullable<
  O['PlatformUsersController_anonymize']['requestBody']
>['content']['application/json'];
export type PlatformUsersControllerAnonymizeResponse =
  O['PlatformUsersController_anonymize']['responses']['200']['content']['application/json'];

// POST /v1/platform/users/{id}/status
export type PlatformUsersControllerChangeStatusPathParams = NonNullable<
  O['PlatformUsersController_changeStatus']['parameters']['path']
>;
export type PlatformUsersControllerChangeStatusBody = NonNullable<
  O['PlatformUsersController_changeStatus']['requestBody']
>['content']['application/json'];
export type PlatformUsersControllerChangeStatusResponse =
  O['PlatformUsersController_changeStatus']['responses']['200']['content']['application/json'];

// GET /v1/platform/users/{id}
export type PlatformUsersControllerGetPathParams = NonNullable<
  O['PlatformUsersController_get']['parameters']['path']
>;
export type PlatformUsersControllerGetResponse =
  O['PlatformUsersController_get']['responses']['200']['content']['application/json'];

// GET /v1/platform/users
export type PlatformUsersControllerListQuery = NonNullable<
  O['PlatformUsersController_list']['parameters']['query']
>;
export type PlatformUsersControllerListResponse =
  O['PlatformUsersController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/platform/users/{id}
export type PlatformUsersControllerUpdatePathParams = NonNullable<
  O['PlatformUsersController_update']['parameters']['path']
>;
export type PlatformUsersControllerUpdateBody = NonNullable<
  O['PlatformUsersController_update']['requestBody']
>['content']['application/json'];
export type PlatformUsersControllerUpdateResponse =
  O['PlatformUsersController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// ProductTypesController
// ─────────────────────────────────────────────────────────────
// GET /v1/marketplace/product-types/{code}
export type ProductTypesControllerFindByCodePathParams = NonNullable<
  O['ProductTypesController_findByCode']['parameters']['path']
>;
export type ProductTypesControllerFindByCodeResponse =
  O['ProductTypesController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/product-types
export type ProductTypesControllerListQuery = NonNullable<
  O['ProductTypesController_list']['parameters']['query']
>;
export type ProductTypesControllerListResponse =
  O['ProductTypesController_list']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// RolePermissionsController
// ─────────────────────────────────────────────────────────────
// GET /v1/access/roles/{roleId}/permissions
export type RolePermissionsControllerListByRolePathParams = NonNullable<
  O['RolePermissionsController_listByRole']['parameters']['path']
>;
export type RolePermissionsControllerListByRoleResponse =
  O['RolePermissionsController_listByRole']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// RolesController
// ─────────────────────────────────────────────────────────────
// POST /v1/access/roles
export type RolesControllerCreateBody = NonNullable<
  O['RolesController_create']['requestBody']
>['content']['application/json'];
export type RolesControllerCreateResponse =
  O['RolesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/access/roles/{id}
export type RolesControllerDeletePathParams = NonNullable<
  O['RolesController_delete']['parameters']['path']
>;

// GET /v1/access/roles/{id}
export type RolesControllerFindByIdPathParams = NonNullable<
  O['RolesController_findById']['parameters']['path']
>;
export type RolesControllerFindByIdResponse =
  O['RolesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/access/roles
export type RolesControllerListQuery = NonNullable<
  O['RolesController_list']['parameters']['query']
>;
export type RolesControllerListResponse =
  O['RolesController_list']['responses']['200']['content']['application/json'];

// GET /v1/access/roles/org/{organizationId}
export type RolesControllerListCustomPathParams = NonNullable<
  O['RolesController_listCustom']['parameters']['path']
>;
export type RolesControllerListCustomResponse =
  O['RolesController_listCustom']['responses']['200']['content']['application/json'];

// GET /v1/access/roles/system
export type RolesControllerListSystemResponse =
  O['RolesController_listSystem']['responses']['200']['content']['application/json'];

// PUT /v1/access/roles/{id}/permissions
export type RolesControllerSetPermissionsPathParams = NonNullable<
  O['RolesController_setPermissions']['parameters']['path']
>;
export type RolesControllerSetPermissionsBody = NonNullable<
  O['RolesController_setPermissions']['requestBody']
>['content']['application/json'];
export type RolesControllerSetPermissionsResponse =
  O['RolesController_setPermissions']['responses']['200']['content']['application/json'];

// PATCH /v1/access/roles/{id}
export type RolesControllerUpdatePathParams = NonNullable<
  O['RolesController_update']['parameters']['path']
>;
export type RolesControllerUpdateBody = NonNullable<
  O['RolesController_update']['requestBody']
>['content']['application/json'];
export type RolesControllerUpdateResponse =
  O['RolesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// SuggestionsController
// ─────────────────────────────────────────────────────────────
// POST /v1/marketplace/suggestions/{id}/accept
export type SuggestionsControllerAcceptPathParams = NonNullable<
  O['SuggestionsController_accept']['parameters']['path']
>;
export type SuggestionsControllerAcceptBody = NonNullable<
  O['SuggestionsController_accept']['requestBody']
>['content']['application/json'];
export type SuggestionsControllerAcceptResponse =
  O['SuggestionsController_accept']['responses']['200']['content']['application/json'];

// GET /v1/marketplace/suggestions
export type SuggestionsControllerListQuery = NonNullable<
  O['SuggestionsController_list']['parameters']['query']
>;
export type SuggestionsControllerListResponse =
  O['SuggestionsController_list']['responses']['200']['content']['application/json'];

// POST /v1/marketplace/suggestions/{id}/reject
export type SuggestionsControllerRejectPathParams = NonNullable<
  O['SuggestionsController_reject']['parameters']['path']
>;
export type SuggestionsControllerRejectBody = NonNullable<
  O['SuggestionsController_reject']['requestBody']
>['content']['application/json'];
export type SuggestionsControllerRejectResponse =
  O['SuggestionsController_reject']['responses']['200']['content']['application/json'];

// POST /v1/marketplace/suggestions/suggest
export type SuggestionsControllerSuggestBody = NonNullable<
  O['SuggestionsController_suggest']['requestBody']
>['content']['application/json'];
export type SuggestionsControllerSuggestResponse =
  O['SuggestionsController_suggest']['responses']['201']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// TaxAuthoritiesController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/tax-authorities
export type TaxAuthoritiesControllerCreateBody = NonNullable<
  O['TaxAuthoritiesController_create']['requestBody']
>['content']['application/json'];
export type TaxAuthoritiesControllerCreateResponse =
  O['TaxAuthoritiesController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/reference/tax-authorities/{id}
export type TaxAuthoritiesControllerDeletePathParams = NonNullable<
  O['TaxAuthoritiesController_delete']['parameters']['path']
>;

// GET /v1/reference/tax-authorities/code/{code}
export type TaxAuthoritiesControllerFindByCodePathParams = NonNullable<
  O['TaxAuthoritiesController_findByCode']['parameters']['path']
>;
export type TaxAuthoritiesControllerFindByCodeResponse =
  O['TaxAuthoritiesController_findByCode']['responses']['200']['content']['application/json'];

// GET /v1/reference/tax-authorities/{id}
export type TaxAuthoritiesControllerFindByIdPathParams = NonNullable<
  O['TaxAuthoritiesController_findById']['parameters']['path']
>;
export type TaxAuthoritiesControllerFindByIdResponse =
  O['TaxAuthoritiesController_findById']['responses']['200']['content']['application/json'];

// GET /v1/reference/tax-authorities
export type TaxAuthoritiesControllerListQuery = NonNullable<
  O['TaxAuthoritiesController_list']['parameters']['query']
>;
export type TaxAuthoritiesControllerListResponse =
  O['TaxAuthoritiesController_list']['responses']['200']['content']['application/json'];

// GET /v1/reference/tax-authorities/country/{countryCode}
export type TaxAuthoritiesControllerListByCountryPathParams = NonNullable<
  O['TaxAuthoritiesController_listByCountry']['parameters']['path']
>;
export type TaxAuthoritiesControllerListByCountryResponse =
  O['TaxAuthoritiesController_listByCountry']['responses']['200']['content']['application/json'];

// PATCH /v1/reference/tax-authorities/{id}
export type TaxAuthoritiesControllerUpdatePathParams = NonNullable<
  O['TaxAuthoritiesController_update']['parameters']['path']
>;
export type TaxAuthoritiesControllerUpdateBody = NonNullable<
  O['TaxAuthoritiesController_update']['requestBody']
>['content']['application/json'];
export type TaxAuthoritiesControllerUpdateResponse =
  O['TaxAuthoritiesController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// TaxCentresController
// ─────────────────────────────────────────────────────────────
// POST /v1/reference/tax-centres
export type TaxCentresControllerCreateBody = NonNullable<
  O['TaxCentresController_create']['requestBody']
>['content']['application/json'];
export type TaxCentresControllerCreateResponse =
  O['TaxCentresController_create']['responses']['201']['content']['application/json'];

// DELETE /v1/reference/tax-centres/{id}
export type TaxCentresControllerDeletePathParams = NonNullable<
  O['TaxCentresController_delete']['parameters']['path']
>;

// GET /v1/reference/tax-centres/authority/{authorityId}
export type TaxCentresControllerFindByAuthorityPathParams = NonNullable<
  O['TaxCentresController_findByAuthority']['parameters']['path']
>;
export type TaxCentresControllerFindByAuthorityResponse =
  O['TaxCentresController_findByAuthority']['responses']['200']['content']['application/json'];

// GET /v1/reference/tax-centres/{id}
export type TaxCentresControllerFindByIdPathParams = NonNullable<
  O['TaxCentresController_findById']['parameters']['path']
>;
export type TaxCentresControllerFindByIdResponse =
  O['TaxCentresController_findById']['responses']['200']['content']['application/json'];

// GET /v1/reference/tax-centres
export type TaxCentresControllerListQuery = NonNullable<
  O['TaxCentresController_list']['parameters']['query']
>;
export type TaxCentresControllerListResponse =
  O['TaxCentresController_list']['responses']['200']['content']['application/json'];

// PATCH /v1/reference/tax-centres/{id}
export type TaxCentresControllerUpdatePathParams = NonNullable<
  O['TaxCentresController_update']['parameters']['path']
>;
export type TaxCentresControllerUpdateBody = NonNullable<
  O['TaxCentresController_update']['requestBody']
>['content']['application/json'];
export type TaxCentresControllerUpdateResponse =
  O['TaxCentresController_update']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// UserConsentsController
// ─────────────────────────────────────────────────────────────
// GET /v1/me/consents
export type UserConsentsControllerListResponse =
  O['UserConsentsController_list']['responses']['200']['content']['application/json'];

// POST /v1/me/consents
export type UserConsentsControllerRecordBody = NonNullable<
  O['UserConsentsController_record']['requestBody']
>['content']['application/json'];
export type UserConsentsControllerRecordResponse =
  O['UserConsentsController_record']['responses']['200']['content']['application/json'];

// ─────────────────────────────────────────────────────────────
// UssdSessionsController
// ─────────────────────────────────────────────────────────────
// POST /v1/ussd/webhook
export type UssdSessionsControllerWebhookHeader = NonNullable<
  O['UssdSessionsController_webhook']['parameters']['header']
>;
export type UssdSessionsControllerWebhookBody = NonNullable<
  O['UssdSessionsController_webhook']['requestBody']
>['content']['application/json'];
export type UssdSessionsControllerWebhookResponse =
  O['UssdSessionsController_webhook']['responses']['200']['content']['application/json'];
