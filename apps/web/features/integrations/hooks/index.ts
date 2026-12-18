'use client';

/**
 * Hooks TanStack Query des ressources d'intégration exposées par l'API.
 *
 * Ce module est la frontière entre les composants React et la façade HTTP
 * `../api` : il fournit une query par lecture et une mutation par commande
 * effectivement disponible. Il n'implémente aucune règle métier et ne
 * fabrique aucune donnée de repli.
 *
 * Portées et isolation :
 * - les ressources plateforme sont rangées sous `integrations/platform`;
 * - les routes et souscriptions organisationnelles utilisent leur propre
 *   espace de cache, indexé par l'identifiant de l'organisation active;
 * - cet identifiant organisationnel ne sert qu'à partitionner le cache : il
 *   n'est jamais transmis à `integrationApi`, qui laisse le serveur le
 *   dériver de la session authentifiée;
 * - les clés des collections imbriquées comprennent les identifiants de
 *   tous leurs parents.
 *
 * Chargement et erreurs :
 * - les requêtes de détail et les ressources imbriquées restent désactivées
 *   tant que leurs identifiants requis ne sont pas disponibles;
 * - les filtres et curseurs sont transmis tels quels à l'API OpenAPI;
 * - les erreurs HTTP restent visibles dans les résultats TanStack Query;
 *   aucune exception n'est avalée et aucun succès de remplacement n'est
 *   retourné.
 *
 * Mutations :
 * - chaque écriture active est idempotente via le client HTTP partagé;
 * - les invalidations ne sont exécutées qu'après la réussite de la commande
 *   et restent limitées aux vues pouvant être affectées;
 * - les types de capacité, la santé et les journaux sont en lecture seule;
 * - les commandes de souscription invalident séparément les caches tenant et
 *   plateforme concernés; le checkout ne considère jamais un retour navigateur
 *   comme une preuve de paiement.
 *
 * Dépendances :
 * - `@tanstack/react-query` pour les queries, mutations et invalidations;
 * - `../api` pour les routes HTTP et les contrats OpenAPI;
 * - `@/lib/state/query-keys` pour les clés canoniques des caches.
 *
 * Ressources DB : aucune connexion directe depuis le navigateur.
 * API : `/v1/integrations/*`.
 *
 * @module features/integrations/hooks
 */
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query';

import { integrationsKeys } from '@/lib/state/query-keys';

import { integrationApi, type IntegrationMutationOptions } from '../api';

/**
 * Options publiques d'une query Intégrations.
 *
 * Les composants peuvent ajuster les options de cache et de rafraîchissement,
 * mais ne peuvent pas remplacer la clé canonique ni la fonction réseau.
 */
type IntegrationQueryOptions<TData> = Omit<UseQueryOptions<TData, Error>, 'queryKey' | 'queryFn'>;

/**
 * Exécute une query canonique en exigeant la présence de ses identifiants.
 *
 * `enabled` fourni par l'appelant peut désactiver davantage la query, mais ne
 * peut pas la réactiver si un identifiant parent est absent.
 *
 * @param queryKey Clé unique contenant la portée, les parents et filtres.
 * @param queryFn Lecture HTTP typée par le contrat OpenAPI.
 * @param options Options TanStack Query sans clé ni fonction remplaçable.
 * @param requiredIds Identifiants nécessaires à la route; liste vide pour un index.
 * @returns État de query et données OpenAPI éventuelles.
 */
function useIntegrationQuery<TData>(
  queryKey: readonly unknown[] | { tuple: readonly unknown[] },
  queryFn: () => Promise<TData>,
  options: IntegrationQueryOptions<TData>,
  requiredIds: readonly (string | null | undefined)[] = [],
): UseQueryResult<TData, Error> {
  const identifiersAvailable = requiredIds.every(
    (identifier) => typeof identifier === 'string' && identifier.length > 0,
  );

  return useQuery({
    queryKey: 'tuple' in queryKey ? [...queryKey.tuple] : queryKey,
    queryFn,
    ...options,
    enabled: identifiersAvailable && (options.enabled ?? true),
  });
}

/**
 * Vérifie un identifiant au moment de l'exécution réseau.
 *
 * La query est normalement désactivée avant cet appel; le contrôle explicite
 * protège néanmoins contre une invocation manuelle de sa fonction sans ID.
 *
 * @param identifier Valeur à transmettre au chemin API.
 * @param name Nom lisible de l'identifiant manquant.
 * @returns L'identifiant validé, inchangé.
 * @throws Error si l'identifiant est absent ou vide.
 */
function requireIntegrationId(identifier: string | null | undefined, name: string): string {
  if (!identifier) {
    throw new Error(`L'identifiant ${name} est requis pour cette requête Intégrations.`);
  }

  return identifier;
}

/**
 * Crée une mutation Intégrations et invalide ses caches après succès seulement.
 *
 * Les clés d'invalidation peuvent dépendre des variables afin de viser les
 * collections du fournisseur, de la connexion ou de l'organisation touchée.
 * Les erreurs de la façade HTTP restent propagées dans le résultat de mutation.
 *
 * @param mutationFn Commande HTTP typée par ses variables et sa réponse.
 * @param invalidationKeys Préfixes affectés, fixes ou calculés depuis les variables.
 * @returns Résultat TanStack Query de la mutation.
 */
function useIntegrationMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidationKeys:
    | readonly (readonly unknown[] | { tuple: readonly unknown[] })[]
    | ((variables: TVariables) => readonly (readonly unknown[] | { tuple: readonly unknown[] })[]),
): UseMutationResult<TData, Error, TVariables> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async (_data, variables) => {
      const keys =
        typeof invalidationKeys === 'function' ? invalidationKeys(variables) : invalidationKeys;

      await Promise.all(
        keys.map((key) =>
          queryClient.invalidateQueries({ queryKey: 'tuple' in key ? [...key.tuple] : key }),
        ),
      );
    },
  });
}

/** Variables de mutation transmettant un corps OpenAPI et une clé facultative. */
export interface IntegrationBodyMutation<TBody> extends IntegrationMutationOptions {
  /** Corps validé par le DTO de l'opération backend. */
  body: TBody;
}

/** Variables de mutation qui ciblent un identifiant et transmettent un corps. */
export interface IntegrationIdBodyMutation<TBody> extends IntegrationBodyMutation<TBody> {
  /** Identifiant de la ressource ciblée. */
  id: string;
}

/** Variables des commandes imbriquées sous un fournisseur. */
export interface IntegrationProviderMutation<TBody> extends IntegrationMutationOptions {
  /** Fournisseur parent déclaré dans le chemin API. */
  providerId: string;
  /** Corps validé par le DTO de la commande. */
  body: TBody;
}

// ════════════════════════════════════════════════════════════════════════════
// Catalogue plateforme : fournisseurs et types de capacité
// ════════════════════════════════════════════════════════════════════════════

/** Liste les fournisseurs plateforme avec curseur et filtres OpenAPI. */
export function useIntegrationProviders(
  query: Parameters<typeof integrationApi.providers.list>[0] = {},
  options: IntegrationQueryOptions<Awaited<ReturnType<typeof integrationApi.providers.list>>> = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.providers.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.providers.list(query),
    () => integrationApi.providers.list(query),
    options,
  );
}

/** Lit un fournisseur plateforme par son identifiant. */
export function useIntegrationProvider(
  providerId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.providers.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.providers.getById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.providers.detail(providerId ?? ''),
    () => integrationApi.providers.getById(requireIntegrationId(providerId, 'providerId')),
    options,
    [providerId],
  );
}

/** Liste le référentiel global, administré par migrations et seeds. */
export function useIntegrationCapabilityTypes(
  query: Parameters<typeof integrationApi.capabilityTypes.list>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.capabilityTypes.list>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.capabilityTypes.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.capabilityTypes.list(query),
    () => integrationApi.capabilityTypes.list(query),
    options,
  );
}

/** Lit un type de capacité à partir de son code stable. */
export function useIntegrationCapabilityType(
  code: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.capabilityTypes.getByCode>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.capabilityTypes.getByCode>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.capabilityTypes.detail(code ?? ''),
    () => integrationApi.capabilityTypes.getByCode(requireIntegrationId(code, 'code')),
    options,
    [code],
  );
}

/** Variables de création d'un fournisseur plateforme. */
export type CreateIntegrationProviderVariables = IntegrationBodyMutation<
  Parameters<typeof integrationApi.providers.create>[0]
>;

/** Variables de mise à jour d'un fournisseur plateforme. */
export type UpdateIntegrationProviderVariables = IntegrationIdBodyMutation<
  Parameters<typeof integrationApi.providers.update>[1]
>;

/** Crée un fournisseur puis rafraîchit le catalogue plateforme. */
export function useCreateIntegrationProvider(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.providers.create>>,
  Error,
  CreateIntegrationProviderVariables
> {
  return useIntegrationMutation(
    ({ body, idempotencyKey }) => integrationApi.providers.create(body, { idempotencyKey }),
    [integrationsKeys.platform.providers.all()],
  );
}

/** Met à jour un fournisseur, ses index et les listes de ses ressources enfants. */
export function useUpdateIntegrationProvider(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.providers.update>>,
  Error,
  UpdateIntegrationProviderVariables
> {
  return useIntegrationMutation(
    ({ id, body, idempotencyKey }) => integrationApi.providers.update(id, body, { idempotencyKey }),
    [
      integrationsKeys.platform.providers.all(),
      integrationsKeys.platform.connections.all(),
      integrationsKeys.platform.plans.all(),
    ],
  );
}

/** Supprime un fournisseur si les contraintes backend le permettent. */
export function useDeleteIntegrationProvider(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.providers.delete>>,
  Error,
  IntegrationMutationOptions & { providerId: string }
> {
  return useIntegrationMutation(
    ({ providerId, idempotencyKey }) =>
      integrationApi.providers.delete(providerId, { idempotencyKey }),
    [
      integrationsKeys.platform.providers.all(),
      integrationsKeys.platform.connections.all(),
      integrationsKeys.platform.plans.all(),
    ],
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Connexions plateforme et ressources enfants
// ════════════════════════════════════════════════════════════════════════════

/** Liste toutes les connexions de plateforme selon les filtres OpenAPI. */
export function useIntegrationConnections(
  query: Parameters<typeof integrationApi.connections.list>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.connections.list>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.connections.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.connections.list(query),
    () => integrationApi.connections.list(query),
    options,
  );
}

/** Lit une connexion plateforme depuis son index global. */
export function useIntegrationConnection(
  connectionId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.connections.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.connections.getById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.connections.detail(connectionId ?? ''),
    () => integrationApi.connections.getById(requireIntegrationId(connectionId, 'connectionId')),
    options,
    [connectionId],
  );
}

/** Liste les connexions rattachées à un fournisseur précis. */
export function useIntegrationProviderConnections(
  providerId: string | null | undefined,
  query: Parameters<typeof integrationApi.connections.listForProvider>[1] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.connections.listForProvider>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.connections.listForProvider>>, Error> {
  const providerConnections = integrationsKeys.platform.connections.forProvider(providerId ?? '');

  return useIntegrationQuery(
    providerConnections.list(query),
    () =>
      integrationApi.connections.listForProvider(
        requireIntegrationId(providerId, 'providerId'),
        query,
      ),
    options,
    [providerId],
  );
}

/** Lit une connexion après vérification serveur de son fournisseur parent. */
export function useIntegrationProviderConnection(
  providerId: string | null | undefined,
  connectionId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.connections.getForProvider>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.connections.getForProvider>>, Error> {
  const providerConnections = integrationsKeys.platform.connections.forProvider(providerId ?? '');

  return useIntegrationQuery(
    providerConnections.detail(connectionId ?? ''),
    () =>
      integrationApi.connections.getForProvider(
        requireIntegrationId(providerId, 'providerId'),
        requireIntegrationId(connectionId, 'connectionId'),
      ),
    options,
    [providerId, connectionId],
  );
}

/** Variables de création de connexion sous un fournisseur. */
export type CreateIntegrationConnectionVariables = IntegrationProviderMutation<
  Parameters<typeof integrationApi.connections.create>[1]
>;

/** Variables de mise à jour d'une connexion sous son fournisseur. */
export interface UpdateIntegrationConnectionVariables extends IntegrationMutationOptions {
  /** Fournisseur parent. */
  providerId: string;
  /** Connexion à modifier. */
  connectionId: string;
  /** Corps OpenAPI de mise à jour. */
  body: Parameters<typeof integrationApi.connections.update>[2];
}

/** Crée une connexion et invalide les index globaux et imbriqués. */
export function useCreateIntegrationConnection(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.connections.create>>,
  Error,
  CreateIntegrationConnectionVariables
> {
  return useIntegrationMutation(
    ({ providerId, body, idempotencyKey }) =>
      integrationApi.connections.create(providerId, body, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.connections.all(),
      integrationsKeys.platform.connections.forProvider(variables.providerId).all(),
    ],
  );
}

/** Met à jour une connexion sans exposer ni manipuler sa valeur secrète. */
export function useUpdateIntegrationConnection(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.connections.update>>,
  Error,
  UpdateIntegrationConnectionVariables
> {
  return useIntegrationMutation(
    ({ providerId, connectionId, body, idempotencyKey }) =>
      integrationApi.connections.update(providerId, connectionId, body, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.connections.all(),
      integrationsKeys.platform.connections.forProvider(variables.providerId).all(),
      integrationsKeys.platform.connections
        .forProvider(variables.providerId)
        .detail(variables.connectionId),
      integrationsKeys.platform.capabilities
        .forConnection(variables.providerId, variables.connectionId)
        .all(),
      integrationsKeys.platform.health.all(),
    ],
  );
}

/** Révoque le secret côté serveur puis rafraîchit la connexion concernée. */
export function useRemoveIntegrationConnectionSecret(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.connections.removeSecret>>,
  Error,
  IntegrationMutationOptions & { providerId: string; connectionId: string }
> {
  return useIntegrationMutation(
    ({ providerId, connectionId, idempotencyKey }) =>
      integrationApi.connections.removeSecret(providerId, connectionId, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.connections.all(),
      integrationsKeys.platform.connections.forProvider(variables.providerId).all(),
      integrationsKeys.platform.connections
        .forProvider(variables.providerId)
        .detail(variables.connectionId),
    ],
  );
}

/** Supprime une connexion lorsque les règles backend l'autorisent. */
export function useDeleteIntegrationConnection(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.connections.delete>>,
  Error,
  IntegrationMutationOptions & { providerId: string; connectionId: string }
> {
  return useIntegrationMutation(
    ({ providerId, connectionId, idempotencyKey }) =>
      integrationApi.connections.delete(providerId, connectionId, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.connections.all(),
      integrationsKeys.platform.connections.forProvider(variables.providerId).all(),
      integrationsKeys.platform.capabilities
        .forConnection(variables.providerId, variables.connectionId)
        .all(),
      integrationsKeys.platform.health.all(),
      integrationsKeys.platform.exchanges.forConnection(variables.connectionId).all(),
      integrationsKeys.platform.inboundEvents.forConnection(variables.connectionId).all(),
    ],
  );
}

/** Liste les capacités depuis l'index plateforme. */
export function useIntegrationCapabilities(
  query: Parameters<typeof integrationApi.capabilities.list>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.capabilities.list>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.capabilities.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.capabilities.list(query),
    () => integrationApi.capabilities.list(query),
    options,
  );
}

/** Lit une capacité depuis l'index plateforme. */
export function useIntegrationCapability(
  capabilityId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.capabilities.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.capabilities.getById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.capabilities.detail(capabilityId ?? ''),
    () => integrationApi.capabilities.getById(requireIntegrationId(capabilityId, 'capabilityId')),
    options,
    [capabilityId],
  );
}

/** Liste les capacités de la connexion et du fournisseur indiqués. */
export function useIntegrationConnectionCapabilities(
  providerId: string | null | undefined,
  connectionId: string | null | undefined,
  query: Parameters<typeof integrationApi.capabilities.listForConnection>[2] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.capabilities.listForConnection>>
  > = {},
): UseQueryResult<
  Awaited<ReturnType<typeof integrationApi.capabilities.listForConnection>>,
  Error
> {
  const connectionCapabilities = integrationsKeys.platform.capabilities.forConnection(
    providerId ?? '',
    connectionId ?? '',
  );

  return useIntegrationQuery(
    connectionCapabilities.list(query),
    () =>
      integrationApi.capabilities.listForConnection(
        requireIntegrationId(providerId, 'providerId'),
        requireIntegrationId(connectionId, 'connectionId'),
        query,
      ),
    options,
    [providerId, connectionId],
  );
}

/** Lit une capacité à travers ses deux parents pour préserver leur cohérence. */
export function useIntegrationConnectionCapability(
  providerId: string | null | undefined,
  connectionId: string | null | undefined,
  capabilityId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.capabilities.getForConnection>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.capabilities.getForConnection>>, Error> {
  const connectionCapabilities = integrationsKeys.platform.capabilities.forConnection(
    providerId ?? '',
    connectionId ?? '',
  );

  return useIntegrationQuery(
    connectionCapabilities.detail(capabilityId ?? ''),
    () =>
      integrationApi.capabilities.getForConnection(
        requireIntegrationId(providerId, 'providerId'),
        requireIntegrationId(connectionId, 'connectionId'),
        requireIntegrationId(capabilityId, 'capabilityId'),
      ),
    options,
    [providerId, connectionId, capabilityId],
  );
}

/** Variables de création d'une capacité de connexion. */
export interface CreateIntegrationCapabilityVariables extends IntegrationMutationOptions {
  /** Fournisseur auquel appartient la connexion. */
  providerId: string;
  /** Connexion à configurer. */
  connectionId: string;
  /** Type et configuration de capacité attendus par l'API. */
  body: Parameters<typeof integrationApi.capabilities.create>[2];
}

/** Variables de mise à jour d'une capacité déjà rattachée. */
export interface UpdateIntegrationCapabilityVariables extends IntegrationMutationOptions {
  /** Fournisseur auquel appartient la connexion. */
  providerId: string;
  /** Connexion à configurer. */
  connectionId: string;
  /** Capacité à modifier sous les parents indiqués. */
  capabilityId: string;
  /** Corps partiel de configuration. */
  body: Parameters<typeof integrationApi.capabilities.update>[3];
}

/** Active une capacité et rafraîchit l'index, la connexion et la santé. */
export function useCreateIntegrationCapability(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.capabilities.create>>,
  Error,
  CreateIntegrationCapabilityVariables
> {
  return useIntegrationMutation(
    ({ providerId, connectionId, body, idempotencyKey }) =>
      integrationApi.capabilities.create(providerId, connectionId, body, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.capabilities.all(),
      integrationsKeys.platform.capabilities
        .forConnection(variables.providerId, variables.connectionId)
        .all(),
      integrationsKeys.platform.health.all(),
    ],
  );
}

/** Modifie une capacité et invalide son index et son état de santé. */
export function useUpdateIntegrationCapability(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.capabilities.update>>,
  Error,
  UpdateIntegrationCapabilityVariables
> {
  return useIntegrationMutation(
    ({ providerId, connectionId, capabilityId, body, idempotencyKey }) =>
      integrationApi.capabilities.update(providerId, connectionId, capabilityId, body, {
        idempotencyKey,
      }),
    (variables) => [
      integrationsKeys.platform.capabilities.all(),
      integrationsKeys.platform.capabilities
        .forConnection(variables.providerId, variables.connectionId)
        .all(),
      integrationsKeys.platform.health.all(),
      integrationsKeys.platform.health.forCapability(variables.capabilityId),
    ],
  );
}

/** Supprime une capacité et rafraîchit les vues de capacité et de santé. */
export function useDeleteIntegrationCapability(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.capabilities.delete>>,
  Error,
  IntegrationMutationOptions & {
    providerId: string;
    connectionId: string;
    capabilityId: string;
  }
> {
  return useIntegrationMutation(
    ({ providerId, connectionId, capabilityId, idempotencyKey }) =>
      integrationApi.capabilities.delete(providerId, connectionId, capabilityId, {
        idempotencyKey,
      }),
    (variables) => [
      integrationsKeys.platform.capabilities.all(),
      integrationsKeys.platform.capabilities
        .forConnection(variables.providerId, variables.connectionId)
        .all(),
      integrationsKeys.platform.health.all(),
      integrationsKeys.platform.health.forCapability(variables.capabilityId),
    ],
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Plans, santé et routes
// ════════════════════════════════════════════════════════════════════════════

/** Liste les plans depuis l'index plateforme. */
export function useIntegrationPlans(
  query: Parameters<typeof integrationApi.plans.list>[0] = {},
  options: IntegrationQueryOptions<Awaited<ReturnType<typeof integrationApi.plans.list>>> = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.plans.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.plans.list(query),
    () => integrationApi.plans.list(query),
    options,
  );
}

/** Liste les plans du fournisseur sélectionné. */
export function useIntegrationProviderPlans(
  providerId: string | null | undefined,
  query: Parameters<typeof integrationApi.plans.listForProvider>[1] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.plans.listForProvider>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.plans.listForProvider>>, Error> {
  const providerPlans = integrationsKeys.platform.plans.forProvider(providerId ?? '');

  return useIntegrationQuery(
    providerPlans.list(query),
    () =>
      integrationApi.plans.listForProvider(requireIntegrationId(providerId, 'providerId'), query),
    options,
    [providerId],
  );
}

/** Lit un plan à l'intérieur du fournisseur parent. */
export function useIntegrationProviderPlan(
  providerId: string | null | undefined,
  planId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.plans.getForProvider>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.plans.getForProvider>>, Error> {
  const providerPlans = integrationsKeys.platform.plans.forProvider(providerId ?? '');

  return useIntegrationQuery(
    providerPlans.detail(planId ?? ''),
    () =>
      integrationApi.plans.getForProvider(
        requireIntegrationId(providerId, 'providerId'),
        requireIntegrationId(planId, 'planId'),
      ),
    options,
    [providerId, planId],
  );
}

/** Variables de création d'un plan sous un fournisseur. */
export type CreateIntegrationPlanVariables = IntegrationProviderMutation<
  Parameters<typeof integrationApi.plans.create>[1]
>;

/** Variables de mise à jour d'un plan sous son fournisseur. */
export interface UpdateIntegrationPlanVariables extends IntegrationMutationOptions {
  /** Fournisseur parent du plan. */
  providerId: string;
  /** Plan à modifier. */
  planId: string;
  /** Corps OpenAPI de la modification. */
  body: Parameters<typeof integrationApi.plans.update>[2];
}

/** Crée un plan et invalide la liste globale ainsi que celle du fournisseur. */
export function useCreateIntegrationPlan(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.plans.create>>,
  Error,
  CreateIntegrationPlanVariables
> {
  return useIntegrationMutation(
    ({ providerId, body, idempotencyKey }) =>
      integrationApi.plans.create(providerId, body, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.plans.all(),
      integrationsKeys.platform.plans.forProvider(variables.providerId).all(),
    ],
  );
}

/** Met à jour un plan sans invalider les données d'un autre fournisseur. */
export function useUpdateIntegrationPlan(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.plans.update>>,
  Error,
  UpdateIntegrationPlanVariables
> {
  return useIntegrationMutation(
    ({ providerId, planId, body, idempotencyKey }) =>
      integrationApi.plans.update(providerId, planId, body, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.plans.all(),
      integrationsKeys.platform.plans.forProvider(variables.providerId).all(),
      integrationsKeys.platform.plans.forProvider(variables.providerId).detail(variables.planId),
    ],
  );
}

/** Supprime un plan en laissant les contraintes de références au backend. */
export function useDeleteIntegrationPlan(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.plans.delete>>,
  Error,
  IntegrationMutationOptions & { providerId: string; planId: string }
> {
  return useIntegrationMutation(
    ({ providerId, planId, idempotencyKey }) =>
      integrationApi.plans.delete(providerId, planId, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.plans.all(),
      integrationsKeys.platform.plans.forProvider(variables.providerId).all(),
    ],
  );
}

/** Liste les états de santé calculés, sans synthétiser les états absents. */
export function useIntegrationHealth(
  query: Parameters<typeof integrationApi.health.list>[0] = {},
  options: IntegrationQueryOptions<Awaited<ReturnType<typeof integrationApi.health.list>>> = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.health.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.health.list(query),
    () => integrationApi.health.list(query),
    options,
  );
}

/** Lit l'état de santé associé à une capacité. */
export function useIntegrationCapabilityHealth(
  capabilityId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.health.getByCapabilityId>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.health.getByCapabilityId>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.health.forCapability(capabilityId ?? ''),
    () =>
      integrationApi.health.getByCapabilityId(requireIntegrationId(capabilityId, 'capabilityId')),
    options,
    [capabilityId],
  );
}

/** Liste les routes plateforme et pays, séparément des routes du tenant. */
export function usePlatformIntegrationRoutes(
  query: Parameters<typeof integrationApi.routes.platform.list>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.routes.platform.list>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.routes.platform.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.routes.list(query),
    () => integrationApi.routes.platform.list(query),
    options,
  );
}

/** Lit une route gérée par la plateforme. */
export function usePlatformIntegrationRoute(
  routeId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.routes.platform.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.routes.platform.getById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.routes.detail(routeId ?? ''),
    () => integrationApi.routes.platform.getById(requireIntegrationId(routeId, 'routeId')),
    options,
    [routeId],
  );
}

/** Liste les routes de l'organisation active; l'ID sert uniquement au cache. */
export function useOrganizationIntegrationRoutes(
  organizationId: string | null | undefined,
  query: Parameters<typeof integrationApi.routes.organization.list>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.routes.organization.list>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.routes.organization.list>>, Error> {
  const organizationKeys = integrationsKeys.organization(organizationId ?? '');

  return useIntegrationQuery(
    organizationKeys.routes.list(query),
    () => integrationApi.routes.organization.list(query),
    options,
    [organizationId],
  );
}

/** Lit une route de l'organisation active; aucun tenant ID n'est envoyé. */
export function useOrganizationIntegrationRoute(
  organizationId: string | null | undefined,
  routeId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.routes.organization.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.routes.organization.getById>>, Error> {
  const organizationKeys = integrationsKeys.organization(organizationId ?? '');

  return useIntegrationQuery(
    organizationKeys.routes.detail(routeId ?? ''),
    () => integrationApi.routes.organization.getById(requireIntegrationId(routeId, 'routeId')),
    options,
    [organizationId, routeId],
  );
}

/** Variables de création d'une route plateforme ou pays. */
export type CreatePlatformIntegrationRouteVariables = IntegrationBodyMutation<
  Parameters<typeof integrationApi.routes.platform.create>[0]
>;

/** Variables de mise à jour d'une route plateforme ou pays. */
export type UpdatePlatformIntegrationRouteVariables = IntegrationIdBodyMutation<
  Parameters<typeof integrationApi.routes.platform.update>[1]
>;

/** Variables de création d'une route organisationnelle; ID tenant local uniquement. */
export interface CreateOrganizationIntegrationRouteVariables extends IntegrationMutationOptions {
  /** ID actif uniquement pour séparer les caches; jamais envoyé au serveur. */
  organizationId: string;
  /** Corps OpenAPI de création. */
  body: Parameters<typeof integrationApi.routes.organization.create>[0];
}

/** Variables de mise à jour d'une route organisationnelle; ID tenant local uniquement. */
export interface UpdateOrganizationIntegrationRouteVariables extends IntegrationMutationOptions {
  /** ID actif uniquement pour séparer les caches; jamais envoyé au serveur. */
  organizationId: string;
  /** Route à modifier sur le tenant de session. */
  routeId: string;
  /** Corps OpenAPI de mise à jour. */
  body: Parameters<typeof integrationApi.routes.organization.update>[1];
}

/** Crée une route plateforme ou pays. */
export function useCreatePlatformIntegrationRoute(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.routes.platform.create>>,
  Error,
  CreatePlatformIntegrationRouteVariables
> {
  return useIntegrationMutation(
    ({ body, idempotencyKey }) => integrationApi.routes.platform.create(body, { idempotencyKey }),
    [integrationsKeys.platform.routes.all()],
  );
}

/** Met à jour une route plateforme ou pays. */
export function useUpdatePlatformIntegrationRoute(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.routes.platform.update>>,
  Error,
  UpdatePlatformIntegrationRouteVariables
> {
  return useIntegrationMutation(
    ({ id, body, idempotencyKey }) =>
      integrationApi.routes.platform.update(id, body, { idempotencyKey }),
    [integrationsKeys.platform.routes.all()],
  );
}

/** Supprime une route plateforme ou pays si elle n'a plus de dépendants. */
export function useDeletePlatformIntegrationRoute(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.routes.platform.delete>>,
  Error,
  IntegrationMutationOptions & { routeId: string }
> {
  return useIntegrationMutation(
    ({ routeId, idempotencyKey }) =>
      integrationApi.routes.platform.delete(routeId, { idempotencyKey }),
    [integrationsKeys.platform.routes.all()],
  );
}

/** Crée une route pour l'organisation issue de la session courante. */
export function useCreateOrganizationIntegrationRoute(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.routes.organization.create>>,
  Error,
  CreateOrganizationIntegrationRouteVariables
> {
  return useIntegrationMutation(
    ({ body, idempotencyKey }) =>
      integrationApi.routes.organization.create(body, { idempotencyKey }),
    (variables) => [integrationsKeys.organization(variables.organizationId).routes.all()],
  );
}

/** Modifie une route du tenant actif sans transmettre son identifiant au backend. */
export function useUpdateOrganizationIntegrationRoute(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.routes.organization.update>>,
  Error,
  UpdateOrganizationIntegrationRouteVariables
> {
  return useIntegrationMutation(
    ({ routeId, body, idempotencyKey }) =>
      integrationApi.routes.organization.update(requireIntegrationId(routeId, 'routeId'), body, {
        idempotencyKey,
      }),
    (variables) => [integrationsKeys.organization(variables.organizationId).routes.all()],
  );
}

/** Supprime une route organisationnelle du tenant authentifié. */
export function useDeleteOrganizationIntegrationRoute(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.routes.organization.delete>>,
  Error,
  IntegrationMutationOptions & { organizationId: string; routeId: string }
> {
  return useIntegrationMutation(
    ({ routeId, idempotencyKey }) =>
      integrationApi.routes.organization.delete(routeId, { idempotencyKey }),
    (variables) => [integrationsKeys.organization(variables.organizationId).routes.all()],
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Journaux en lecture seule : échanges et événements entrants
// ════════════════════════════════════════════════════════════════════════════

/** Liste les échanges plateforme avec filtres, limite et curseur. */
export function useIntegrationExchanges(
  query: Parameters<typeof integrationApi.exchanges.list>[0] = {},
  options: IntegrationQueryOptions<Awaited<ReturnType<typeof integrationApi.exchanges.list>>> = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.exchanges.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.exchanges.list(query),
    () => integrationApi.exchanges.list(query),
    options,
  );
}

/** Lit un échange depuis l'index des journaux plateforme. */
export function useIntegrationExchange(
  exchangeId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.exchanges.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.exchanges.getById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.exchanges.detail(exchangeId ?? ''),
    () => integrationApi.exchanges.getById(requireIntegrationId(exchangeId, 'exchangeId')),
    options,
    [exchangeId],
  );
}

/** Liste les échanges d'une connexion sans charger tout le journal. */
export function useIntegrationConnectionExchanges(
  connectionId: string | null | undefined,
  query: Parameters<typeof integrationApi.exchanges.listForConnection>[1] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.exchanges.listForConnection>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.exchanges.listForConnection>>, Error> {
  const connectionExchanges = integrationsKeys.platform.exchanges.forConnection(connectionId ?? '');

  return useIntegrationQuery(
    connectionExchanges.list(query),
    () =>
      integrationApi.exchanges.listForConnection(
        requireIntegrationId(connectionId, 'connectionId'),
        query,
      ),
    options,
    [connectionId],
  );
}

/** Lit un échange après vérification de sa connexion parente. */
export function useIntegrationConnectionExchange(
  connectionId: string | null | undefined,
  exchangeId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.exchanges.getForConnection>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.exchanges.getForConnection>>, Error> {
  const connectionExchanges = integrationsKeys.platform.exchanges.forConnection(connectionId ?? '');

  return useIntegrationQuery(
    connectionExchanges.detail(exchangeId ?? ''),
    () =>
      integrationApi.exchanges.getForConnection(
        requireIntegrationId(connectionId, 'connectionId'),
        requireIntegrationId(exchangeId, 'exchangeId'),
      ),
    options,
    [connectionId, exchangeId],
  );
}

/** Liste les événements entrants avec les filtres et le curseur OpenAPI. */
export function useIntegrationInboundEvents(
  query: Parameters<typeof integrationApi.inboundEvents.list>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.inboundEvents.list>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.inboundEvents.list>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.inboundEvents.list(query),
    () => integrationApi.inboundEvents.list(query),
    options,
  );
}

/** Lit un événement entrant depuis l'index plateforme filtré. */
export function useIntegrationInboundEvent(
  eventId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.inboundEvents.getById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.inboundEvents.getById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.inboundEvents.detail(eventId ?? ''),
    () => integrationApi.inboundEvents.getById(requireIntegrationId(eventId, 'eventId')),
    options,
    [eventId],
  );
}

/** Liste les événements d'une connexion sans demander les payloads bruts. */
export function useIntegrationConnectionInboundEvents(
  connectionId: string | null | undefined,
  query: Parameters<typeof integrationApi.inboundEvents.listForConnection>[1] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.inboundEvents.listForConnection>>
  > = {},
): UseQueryResult<
  Awaited<ReturnType<typeof integrationApi.inboundEvents.listForConnection>>,
  Error
> {
  const connectionEvents = integrationsKeys.platform.inboundEvents.forConnection(
    connectionId ?? '',
  );

  return useIntegrationQuery(
    connectionEvents.list(query),
    () =>
      integrationApi.inboundEvents.listForConnection(
        requireIntegrationId(connectionId, 'connectionId'),
        query,
      ),
    options,
    [connectionId],
  );
}

/** Lit un événement et confirme son appartenance à la connexion parente. */
export function useIntegrationConnectionInboundEvent(
  connectionId: string | null | undefined,
  eventId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.inboundEvents.getForConnection>>
  > = {},
): UseQueryResult<
  Awaited<ReturnType<typeof integrationApi.inboundEvents.getForConnection>>,
  Error
> {
  const connectionEvents = integrationsKeys.platform.inboundEvents.forConnection(
    connectionId ?? '',
  );

  return useIntegrationQuery(
    connectionEvents.detail(eventId ?? ''),
    () =>
      integrationApi.inboundEvents.getForConnection(
        requireIntegrationId(connectionId, 'connectionId'),
        requireIntegrationId(eventId, 'eventId'),
      ),
    options,
    [connectionId, eventId],
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Souscriptions organisationnelles et lectures plateforme
// ════════════════════════════════════════════════════════════════════════════

/** Liste les souscriptions visibles par la plateforme, filtrables par tenant. */
export function usePlatformIntegrationSubscriptions(
  query: Parameters<typeof integrationApi.subscriptions.listPlatform>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.subscriptions.listPlatform>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.subscriptions.listPlatform>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.subscriptions.list(query),
    () => integrationApi.subscriptions.listPlatform(query),
    options,
  );
}

/** Lit une souscription dans la vue plateforme administrateur. */
export function usePlatformIntegrationSubscription(
  subscriptionId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.subscriptions.getPlatformById>>
  > = {},
): UseQueryResult<Awaited<ReturnType<typeof integrationApi.subscriptions.getPlatformById>>, Error> {
  return useIntegrationQuery(
    integrationsKeys.platform.subscriptions.detail(subscriptionId ?? ''),
    () =>
      integrationApi.subscriptions.getPlatformById(
        requireIntegrationId(subscriptionId, 'subscriptionId'),
      ),
    options,
    [subscriptionId],
  );
}

/**
 * Liste les souscriptions de l'organisation active.
 *
 * `organizationId` est nécessaire uniquement à l'isolation du cache; il
 * n'est ni placé dans le chemin ni transmis comme filtre au serveur.
 */
export function useOrganizationIntegrationSubscriptions(
  organizationId: string | null | undefined,
  query: Parameters<typeof integrationApi.subscriptions.listForOrganization>[0] = {},
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.subscriptions.listForOrganization>>
  > = {},
): UseQueryResult<
  Awaited<ReturnType<typeof integrationApi.subscriptions.listForOrganization>>,
  Error
> {
  const organizationKeys = integrationsKeys.organization(organizationId ?? '');

  return useIntegrationQuery(
    organizationKeys.subscriptions.list(query),
    () => integrationApi.subscriptions.listForOrganization(query),
    options,
    [organizationId],
  );
}

/** Lit une souscription de l'organisation active; la portée vient de session. */
export function useOrganizationIntegrationSubscription(
  organizationId: string | null | undefined,
  subscriptionId: string | null | undefined,
  options: IntegrationQueryOptions<
    Awaited<ReturnType<typeof integrationApi.subscriptions.getForOrganizationById>>
  > = {},
): UseQueryResult<
  Awaited<ReturnType<typeof integrationApi.subscriptions.getForOrganizationById>>,
  Error
> {
  const organizationKeys = integrationsKeys.organization(organizationId ?? '');

  return useIntegrationQuery(
    organizationKeys.subscriptions.detail(subscriptionId ?? ''),
    () =>
      integrationApi.subscriptions.getForOrganizationById(
        requireIntegrationId(subscriptionId, 'subscriptionId'),
      ),
    options,
    [organizationId, subscriptionId],
  );
}

/** Variables de création; l'organisation partitionne le cache, pas l'URL. */
export interface CreateIntegrationSubscriptionVariables extends IntegrationBodyMutation<
  Parameters<typeof integrationApi.subscriptions.createForOrganization>[0]
> {
  /** UUID de cache de l'organisation active; jamais transmis à l'API. */
  organizationId: string;
}

/** Crée une demande puis rafraîchit ses vues tenant et plateforme. */
export function useCreateIntegrationSubscription(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.subscriptions.createForOrganization>>,
  Error,
  CreateIntegrationSubscriptionVariables
> {
  return useIntegrationMutation(
    ({ body, idempotencyKey }) =>
      integrationApi.subscriptions.createForOrganization(body, { idempotencyKey }),
    (variables) => [
      integrationsKeys.platform.subscriptions.all(),
      integrationsKeys.organization(variables.organizationId).subscriptions.all(),
    ],
  );
}

/** Variables du changement de plan avant la première charge. */
export interface UpdateIntegrationSubscriptionVariables extends IntegrationMutationOptions {
  /** UUID utilisé uniquement pour isoler et invalider le cache tenant. */
  organizationId: string;
  /** UUID de la souscription tenant. */
  subscriptionId: string;
  /** Corps OpenAPI du nouveau plan. */
  body: Parameters<typeof integrationApi.subscriptions.updateForOrganization>[1];
}

/** Met à jour un plan pending et invalide le détail plus les listes. */
export function useUpdateIntegrationSubscription(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.subscriptions.updateForOrganization>>,
  Error,
  UpdateIntegrationSubscriptionVariables
> {
  return useIntegrationMutation(
    ({ subscriptionId, body, idempotencyKey }) =>
      integrationApi.subscriptions.updateForOrganization(subscriptionId, body, {
        idempotencyKey,
      }),
    (variables) => [
      integrationsKeys.platform.subscriptions.all(),
      integrationsKeys.organization(variables.organizationId).subscriptions.all(),
      integrationsKeys
        .organization(variables.organizationId)
        .subscriptions.detail(variables.subscriptionId),
    ],
  );
}

/** Variables d'annulation d'une souscription tenant. */
export interface CancelIntegrationSubscriptionVariables extends IntegrationMutationOptions {
  /** UUID utilisé uniquement pour isoler et invalider le cache tenant. */
  organizationId: string;
  /** UUID de la souscription tenant. */
  subscriptionId: string;
}

/** Annule une souscription et rafraîchit les lectures de souscriptions. */
export function useCancelIntegrationSubscription(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.subscriptions.cancelForOrganization>>,
  Error,
  CancelIntegrationSubscriptionVariables
> {
  return useIntegrationMutation(
    ({ subscriptionId, idempotencyKey }) =>
      integrationApi.subscriptions.cancelForOrganization(subscriptionId, {
        idempotencyKey,
      }),
    (variables) => [
      integrationsKeys.platform.subscriptions.all(),
      integrationsKeys.organization(variables.organizationId).subscriptions.all(),
      integrationsKeys
        .organization(variables.organizationId)
        .subscriptions.detail(variables.subscriptionId),
    ],
  );
}

/** Variables de démarrage du checkout d'une souscription pending. */
export interface StartIntegrationSubscriptionCheckoutVariables extends IntegrationMutationOptions {
  /** UUID utilisé uniquement pour isoler et invalider le cache tenant. */
  organizationId: string;
  /** UUID de la souscription tenant. */
  subscriptionId: string;
  /** Corps OpenAPI du canal de paiement. */
  body: Parameters<typeof integrationApi.subscriptions.startCheckoutForOrganization>[1];
}

/**
 * Démarre le checkout; une souscription reste pending jusqu'au webhook vérifié.
 */
export function useStartIntegrationSubscriptionCheckout(): UseMutationResult<
  Awaited<ReturnType<typeof integrationApi.subscriptions.startCheckoutForOrganization>>,
  Error,
  StartIntegrationSubscriptionCheckoutVariables
> {
  return useIntegrationMutation(
    ({ subscriptionId, body, idempotencyKey }) =>
      integrationApi.subscriptions.startCheckoutForOrganization(subscriptionId, body, {
        idempotencyKey,
      }),
    (variables) => [
      integrationsKeys.platform.subscriptions.all(),
      integrationsKeys.organization(variables.organizationId).subscriptions.all(),
      integrationsKeys
        .organization(variables.organizationId)
        .subscriptions.detail(variables.subscriptionId),
    ],
  );
}
