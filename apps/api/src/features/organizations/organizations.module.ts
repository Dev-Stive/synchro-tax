/**
 * Rôle : Module NestJS de la feature **organizations** — point
 * d'agrégation de toutes les ressources de l'organisation (profil,
 * branding, marketplace, identifiants, vérifications, memberships,
 * access grants, invitations, exercices fiscaux, self-service).
 *
 * ⚠️ **11 contrôleurs, 8 repositories, 8 services, 7 use-cases** —
 *    chaque classe est fournie **ici** (feature-scoped) et n'est
 *    partagée cross-feature que via les `exports`.
 *
 * ⚠️ **Duplication cross-feature (temporaire)** :
 *    - `UsersRepository` (features/auth) — injecté par
 *      `CreateOrganizationUseCase` (vérifie que le créateur existe).
 *    - `BusinessPartiesRepository` (features/accounting) — injecté par
 *      `AcceptInvitationUseCase` (crée un client/fournisseur).
 *
 *    Les rôles ne sont pas dupliqués : `AccessControlModule` fournit son
 *    `RolesRepository` standard au `CreateOrganizationUseCase`.
 *
 *    **Pourquoi dupliquer au lieu d'importer les modules ?** →
 *    `AuthModule` importe DÉJÀ `OrganizationsModule` (pour
 *    `OrganizationsRepository`, `OrganizationMembershipsRepository`,
 *    `OrganizationsService`). Importer `AuthModule` ici créerait une
 *    dépendance circulaire (NestJS refuserait au boot).
 *
 *    Les deux classes sont des `SqlRepository` **sans état** : chaque
 *    instance ne fait que wrapper le `TenantContextRunner` `@Global()`
 *    (fourni par `DatabaseModule`). Deux instances en mémoire = deux
 *    pointeurs vers le même pool pg — pas de conflit, pas de fuite.
 *
 *    **Dette technique** : quand un module `IdentityCoreModule` (ou
 *    l'export `@Global()` de `UsersRepository`) sera créé, retirer les
 *    2 providers locaux et les remplacements par des `imports`.
 *
 * ⚠️ **Exports** : seuls `OrganizationsRepository`,
 *    `OrganizationMembershipsRepository` et `OrganizationsService`
 *    sont exportés — ce sont les 3 seules classes consommées par
 *    d'autres features (`auth` pour `LoginByOrgUseCase` /
 *    `RegisterForOrgUseCase`, `accounting` pour la résolution d'org).
 *    Les autres (identifiers, verifications, grants, invitations,
 *    fiscal-years) restent privés à cette feature.
 *
 * Dépend de :
 *   - `apps/api/src/database/database.module.ts` (`@Global()` — Pool,
 *     `TenantContextRunner`)
 *   - `apps/api/src/common/common.module.ts` (`@Global()` — filtre,
 *     guards, i18n)
 *   - `apps/api/src/features/access-control/access-control.module.ts`
 *     (`RolesRepository` pour le bootstrap du propriétaire)
 *   - `apps/api/src/config/configuration.ts` (via `ConfigModule.forRoot({isGlobal:true})`
 *     dans `AppModule` — pas d'import explicite nécessaire ici)
 *
 * Ressources DB touchées : `organizations`, `organization_identifiers`,
 *   `organization_verifications`, `organization_memberships`,
 *   `access_grants`, `invitations`, `fiscal_years`, `users` (lecture
 *   via `UsersRepository`), `business_parties` (INSERT via
 *   `BusinessPartiesRepository`.
 *
 * Stockage touché : bucket privé `guc-documents` via les primitives
 *   génériques de `StorageService` utilisées par l'organisation.
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0013_cemac_multicountry`
 *   - `0024_organization_marketplace`
 *   - `0030_organization_memberships_self_read`
 */

import { Module } from '@nestjs/common';

// ── Modules transverses (@Global) ──────────────────────────────────────
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';
import { ReferenceModule } from '../reference/reference.module';
import { SupabaseModule } from '../../supabase/supabase.module';
import { AccessControlModule } from '../access-control/access-control.module';

// ── Cross-feature repositories (dupliqués — voir JSDoc) ────────────────
import { UsersRepository } from '../auth/users/users.repository';
import { BusinessPartiesRepository } from '../accounting/business-parties/business-parties.repository';

// ── Controllers ────────────────────────────────────────────────────────
// org-scoped
import { OrganizationsController } from './organizations/organizations.controller';
import { OrganizationIdentifiersController } from './organization-identifiers/organization-identifiers.controller';
import { OrganizationVerificationsController } from './organization-verifications/organization-verifications.controller';
import { OrganizationMembershipsController } from './organization-memberships/organization-memberships.controller';
import { AccessGrantsController } from './access-grants/access-grants.controller';
import {
  InvitationsController,
  InvitationsPublicController,
} from './invitations/invitations.controller';
import { FiscalYearsController } from './fiscal-years/fiscal-years.controller';
// self-service
import { MyOrganizationsController } from './my-organizations/my-organizations.controller';
// plateforme
import { PlatformOrganizationsController } from './organizations/platform.controller';

// ── Repositories ───────────────────────────────────────────────────────
import { OrganizationsRepository } from './organizations/organizations.repository';
import { OrganizationIdentifiersRepository } from './organization-identifiers/organization-identifiers.repository';
import { OrganizationVerificationsRepository } from './organization-verifications/organization-verifications.repository';
import { OrganizationMembershipsRepository } from './organization-memberships/organization-memberships.repository';
import { AccessGrantsRepository } from './access-grants/access-grants.repository';
import { InvitationsRepository } from './invitations/invitations.repository';
import { FiscalYearsRepository } from './fiscal-years/fiscal-years.repository';
import { MyOrganizationsRepository } from './my-organizations/my-organizations.repository';

// ── Services ───────────────────────────────────────────────────────────
import { OrganizationsService } from './organizations/organizations.service';
import { OrganizationIdentifiersService } from './organization-identifiers/organization-identifiers.service';
import { OrganizationVerificationsService } from './organization-verifications/organization-verifications.service';
import { OrganizationMembershipsService } from './organization-memberships/organization-memberships.service';
import { AccessGrantsService } from './access-grants/access-grants.service';
import { InvitationsService } from './invitations/invitations.service';
import { FiscalYearsService } from './fiscal-years/fiscal-years.service';
import { MyOrganizationsService } from './my-organizations/my-organizations.service';

// ── Use-cases ──────────────────────────────────────────────────────────
import { CreateOrganizationUseCase } from './use-cases/create-organization.use-case';
import { OpenCloseFiscalYearUseCase } from './use-cases/open-close-fiscal-year.use-case';
import { PreviewInvitationUseCase } from './use-cases/preview-invitation.use-case';
import { VerifyIdentifierUseCase } from './use-cases/verify-identifier.use-case';
import { InviteMemberUseCase } from './use-cases/invite-member.use-case';
import { AcceptInvitationUseCase } from './use-cases/accept-invitation.use-case';
import { RevokeAccessUseCase } from './use-cases/revoke-access.use-case';

/**
 * Module NestJS de la feature `organizations`.
 *
 * Déclare **11 contrôleurs** (admin org-scoped + self-service
 * `/v1/me/organizations` + plateforme `platform/organizations` +
 * public `invitations/:token/*` et images de marque), **8 repositories**,
 * **9 services**,
 * **7 use-cases**, et **2 repositories cross-feature** (dupliqués pour
 * éviter le cycle avec `AuthModule` — voir JSDoc du fichier).
 */
@Module({
  imports: [
    // `@Global()` déjà, mais réimport explicite → garantit que
    // `TenantContextRunner` et `CommonModule` sont chargés AVANT ce
    // module (résolution d'ordre NestJS au boot).
    DatabaseModule,
    CommonModule,
    ReferenceModule,
    SupabaseModule,
    AccessControlModule,
  ],

  controllers: [
    // ── org-scoped (3 guards : Session + Organization + Permissions) ──
    OrganizationsController,
    OrganizationIdentifiersController,
    OrganizationVerificationsController,
    OrganizationMembershipsController,
    AccessGrantsController,
    InvitationsController,
    FiscalYearsController,

    // ── public + auth cross-org (SessionGuard seul sur accept) ────────
    // `@Public()` sur preview, SessionGuard sur accept.
    // Pas d'OrganizationGuard (pas de :organizationId dans le path).
    InvitationsPublicController,

    // ── self-service (`/v1/me/*`, SessionGuard seul) ──────────────────
    MyOrganizationsController,

    // ── plateforme (`/v1/platform/*`, SessionGuard + PlatformRoleGuard
    //    local `@UseGuards` sur le contrôleur) ─────────────────────────
    PlatformOrganizationsController,
  ],

  providers: [
    // ══════════════════════════════════════════════════════════════════
    // REPOSITORIES (8)
    // ══════════════════════════════════════════════════════════════════
    OrganizationsRepository,
    OrganizationIdentifiersRepository,
    OrganizationVerificationsRepository,
    OrganizationMembershipsRepository,
    AccessGrantsRepository,
    InvitationsRepository,
    FiscalYearsRepository,
    MyOrganizationsRepository,

    // ══════════════════════════════════════════════════════════════════
    // SERVICES (8)
    // ══════════════════════════════════════════════════════════════════
    OrganizationsService,
    OrganizationIdentifiersService,
    OrganizationVerificationsService,
    OrganizationMembershipsService,
    AccessGrantsService,
    InvitationsService,
    FiscalYearsService,
    MyOrganizationsService,

    // ══════════════════════════════════════════════════════════════════
    // USE-CASES (7)
    // ══════════════════════════════════════════════════════════════════
    CreateOrganizationUseCase,
    OpenCloseFiscalYearUseCase,
    PreviewInvitationUseCase,
    VerifyIdentifierUseCase,
    InviteMemberUseCase,
    AcceptInvitationUseCase,
    RevokeAccessUseCase,

    // ══════════════════════════════════════════════════════════════════
    // CROSS-FEATURE REPOSITORIES (dupliqués — voir JSDoc du fichier)
    // ══════════════════════════════════════════════════════════════════
    //
    // Requis par :
    //   - CreateOrganizationUseCase    → UsersRepository.findById
    //   - AcceptInvitationUseCase      → BusinessPartiesRepository
    //                                     (.findByOrgAndUser + .createForUser)
    //
    // Sans état (wrap TenantContextRunner @Global) → duplication sûre.
    // À remplacer par `imports: [AuthModule, AccountingModule]` dès
    // qu'un module partagé `IdentityCoreModule` sera créé.
    UsersRepository,
    BusinessPartiesRepository,
  ],

  exports: [
    // ══════════════════════════════════════════════════════════════════
    // EXPORTS (uniquement ce qui est consommé cross-feature)
    // ══════════════════════════════════════════════════════════════════
    //
    // Consommé par AuthModule :
    //   - LoginByOrgUseCase     → OrganizationsRepository.findBySlug
    //   - LoginByOrgUseCase     → OrganizationMembershipsRepository
    //                             .findByOrgAndUser
    //   - RegisterForOrgUseCase → OrganizationsRepository.findBySlug
    //   - AuthModule (futur)    → OrganizationsService
    //
    // Consommé par AccountingModule :
    //   - (futur) résolution d'org dans les use-cases facture
    OrganizationsRepository,
    OrganizationMembershipsRepository,
    OrganizationsService,
    MyOrganizationsService,
  ],
})
export class OrganizationsModule {}
