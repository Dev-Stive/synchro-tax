/**
 * Rôle : Test E2E global : boot l'API et vérifie /health/live, /health/ready, et le rejet sans session sur une route protégée.
 *
 * Dépend de :
 *   - apps/api/src/main.ts
 *
 * À implémenter :
 *   - describe('App (e2e)', ...)
 *   - it('/health/live (GET) retourne 200')
 *   - it('/v1/auth/users (GET) sans session → 401')
 *   - it('/health/ready (GET) vérifie DB + Redis')
 */
import { describe, it } from 'vitest';

/** Tests app.e2e-spec. */
describe('app.e2e-spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
