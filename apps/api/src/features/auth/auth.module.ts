/**
 * Rôle : Module de la feature auth. Déclare les 8 contrôleurs self-service
 * + platform, leurs services/repositories, et les 8 use-cases de la façade
 * /v1/auth. Importe `DatabaseModule` (Pool + TenantContextRunner) et
 * `CommonModule` (filtre RFC 9457, guards globaux, i18n).
 *
 * N'exporte que ce qui est réellement consommé par un autre module
 * (`UsersService` et `UsersRepository` pour organizations, `SessionsService`
 * pour les futurs use-cases cross-feature).
 *
 * Dépend de :
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *   - apps/api/src/auth/auth.module.ts (transverse — PasswordService,
 *     SessionTokenService, MfaTotpService, exportés @Global() côté AppModule)
 *
 * Ressources DB touchées (via les repositories) : users, user_consents,
 * user_sessions, verification_challenges, devices, mfa_factors,
 * mfa_recovery_codes, ussd_sessions.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security, 0024_organization_marketplace
 */

import { Module } from '@nestjs/common';

import { CommonModule } from '../../common/common.module.js';
import { DatabaseModule } from '../../database/database.module.js';

// ── Controllers ────────────────────────────────────────────────────────
import { AuthController } from './auth.controller.js';
import { MeController } from './sessions/me.controller.js';
import { MfaFactorsController } from './mfa-factors/mfa-factors.controller.js';
import { MfaRecoveryCodesController } from './mfa-recovery-codes/mfa-recovery-codes.controller.js';
import { DevicesController } from './devices/devices.controller.js';
import { UserConsentsController } from './user-consents/user-consents.controller.js';
import { UssdSessionsController } from './ussd-sessions/ussd-sessions.controller.js';
import { PlatformUsersController } from './users/users.controller.js';

// ── Repositories ───────────────────────────────────────────────────────
import { UsersRepository } from './users/users.repository.js';
import { SessionsRepository } from './sessions/sessions.repository.js';
import { VerificationChallengesRepository } from './verification-challenges/verification-challenges.repository.js';
import { MfaFactorsRepository } from './mfa-factors/mfa-factors.repository.js';
import { MfaRecoveryCodesRepository } from './mfa-recovery-codes/mfa-recovery-codes.repository.js';
import { DevicesRepository } from './devices/devices.repository.js';
import { UserConsentsRepository } from './user-consents/user-consents.repository.js';
import { UssdSessionsRepository } from './ussd-sessions/ussd-sessions.repository.js';

// ── Services ───────────────────────────────────────────────────────────
import { UsersService } from './users/users.service.js';
import { SessionsService } from './sessions/sessions.service.js';
import { VerificationChallengesService } from './verification-challenges/verification-challenges.service.js';
import { MfaFactorsService } from './mfa-factors/mfa-factors.service.js';
import { MfaRecoveryCodesService } from './mfa-recovery-codes/mfa-recovery-codes.service.js';
import { DevicesService } from './devices/devices.service.js';
import { UserConsentsService } from './user-consents/user-consents.service.js';
import { UssdSessionsService } from './ussd-sessions/ussd-sessions.service.js';

// ── Use-cases ──────────────────────────────────────────────────────────
import { LoginUseCase } from './use-cases/login.use-case.js';
import { RegisterUseCase } from './use-cases/register.use-case.js';
import { LoginByOrgUseCase } from './use-cases/login-by-org.use-case.js';
import { RegisterForOrgUseCase } from './use-cases/register-for-org.use-case.js';
import { LogoutUseCase } from './use-cases/logout.use-case.js';
import { VerifyContactUseCase } from './use-cases/verify-contact.use-case.js';
import { PasswordResetUseCase } from './use-cases/password-reset.use-case.js';
import { MfaChallengeUseCase } from './use-cases/mfa-challenge.use-case.js';
import { MfaEnrollUseCase } from './use-cases/mfa-enroll.use-case.js';
import { UssdSessionUseCase } from './use-cases/ussd-session.use-case.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';

@Module({
  imports: [
    DatabaseModule,
    CommonModule,
    OrganizationsModule,
    AccountingModule,
  ],
  controllers: [
    AuthController,
    MeController,
    MfaFactorsController,
    MfaRecoveryCodesController,
    DevicesController,
    UserConsentsController,
    UssdSessionsController,
    PlatformUsersController,
  ],
  providers: [
    // Repositories
    UsersRepository,
    SessionsRepository,
    VerificationChallengesRepository,
    MfaFactorsRepository,
    MfaRecoveryCodesRepository,
    DevicesRepository,
    UserConsentsRepository,
    UssdSessionsRepository,
    // Services
    UsersService,
    SessionsService,
    VerificationChallengesService,
    MfaFactorsService,
    MfaRecoveryCodesService,
    DevicesService,
    UserConsentsService,
    UssdSessionsService,
    // Use-cases
    LoginUseCase,
    RegisterUseCase,
    LoginByOrgUseCase,
    RegisterForOrgUseCase,
    LogoutUseCase,
    VerifyContactUseCase,
    PasswordResetUseCase,
    MfaChallengeUseCase,
    MfaEnrollUseCase,
    UssdSessionUseCase,
  ],
  exports: [UsersService, UsersRepository, SessionsService],
})
export class AuthModule {}
