/**
 * Rôle : Factory du module `@nestjs/observe`. Crée et exporte la paire
 * `{ ObserveModule, ObserveInstrument }` utilisée par `app.module.ts`
 * (enregistrement du module) et `main.ts` (hook d'instrumentation).
 *
 * Dépend de :
 *   - `@nestjs/observe` (createObserveModule)
 *
 * À respecter :
 *   - `createObserveModule()` DOIT être appelé **une seule fois** dans
 *     toute l'application, typiquement dans un fichier racine dédié
 *     (`observe.ts`) importé par `app.module.ts` et `main.ts`.
 *   - `ObserveModule` sert à l'enregistrement DI (via `forRoot` /
 *     `forRootAsync`).
 *   - `ObserveInstrument` sert au hook de bootstrap Nest
 *     (`NestFactory.create(AppModule, { instrument: ObserveInstrument })`).
 *   - ⚠️ NodeNext : ce fichier est un module ES, aucun import relatif
 *     n'est nécessaire ici (import de package uniquement).
 *
 * ⚠️ Le SDK `@nestjs/observe` est **ESM only** — il nécessite Node.js
 * ≥ 20.19 ou ≥ 22.12 pour être chargé depuis du CommonJS compilé[reference:3].
 *
 * Référence :
 *   - https://docs.nestjs.com/observability/sdk
 *   - https://www.npmjs.com/package/@nestjs/observe
 */

import { createObserveModule } from '@nestjs/observe';

/**
 * Paire `{ ObserveModule, ObserveInstrument }` retournée par
 * `createObserveModule()`.
 *
 * - `ObserveModule` : module Nest dynamique à importer dans `AppModule`.
 * - `ObserveInstrument` : hook d'instrumentation à passer à
 *   `NestFactory.create()` pour que le SDK s'attache au cycle de vie
 *   des requêtes avant que le trafic ne commence.
 *
 * ⚠️ Ne pas déstructurer dans un autre fichier : importer `ObserveModule`
 * et `ObserveInstrument` **depuis ce fichier** garantit qu'ils partagent
 * la même configuration interne (le SDK les lie à la même instance)[reference:5].
 */
export const { ObserveModule, ObserveInstrument } = createObserveModule();
