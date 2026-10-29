/*{
    name: 'reference/exchange-rates',
    description:
      'Taux de change historisés (**append-only**, trigger ' +
      '`exchange_rates_append_only` refuse UPDATE/DELETE) + endpoint de ' +
      'conversion `POST /convert` (pure lecture : SELECT du taux le plus ' +
      'récent ≤ date + multiplication, aucune écriture). La parité fixe ' +
      'EUR → XAF (`655.957`) est seedée. SessionGuard-only. Le sync ' +
      'automatique (BEAC, providers) est déclenché par un worker ' +
      '(`apps/api/src/workers/sync-exchange-rates.ts`, Vague 7) — **pas ' +
      'd’endpoint HTTP de sync** dans ce contrôleur (voir ' +
      '`platform-reference.controller.ts` Vague 5bis si besoin admin).',
  },

  // apps/api/src/workers/sync-exchange-rates.worker.ts
@Injectable()
export class SyncExchangeRatesWorker {
  constructor(private readonly useCase: SyncExchangeRatesUseCase) {}

  @Cron('0 6 * * *') // 6h UTC tous les jours
  async run(): Promise<void> {
    const result = await this.useCase.execute({});
    // Log : { inserted, updated: 0, skipped, errors }
  }
}
*/
