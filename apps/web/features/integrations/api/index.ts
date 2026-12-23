/**
 * Façade HTTP unique de la feature Intégrations côté navigateur.
 *
 * La façade ne contient ni règle métier, ni contrôle d'autorisation local,
 * ni données de démonstration. Chaque méthode correspond à une opération
 * présente dans les contrôleurs NestJS et utilise exclusivement le contrat
 * OpenAPI généré dans `@workspace/contracts`.
 *
 * Portées réseau :
 * - les ressources plateforme sont accessibles sous `/v1/integrations` et
 *   leur autorisation est vérifiée par le backend;
 * - les routes et souscriptions organisationnelles utilisent les endpoints
 *   `/v1/integrations/organization/*`, qui dérivent le tenant de la session;
 * - aucun identifiant d'organisation n'est transmis dans le chemin, la query
 *   ou le corps d'une requête organisationnelle;
 * - les commandes de souscription acceptent uniquement un `planId` et des
 *   coordonnées de paiement facultatives; tarif, organisation et fournisseur
 *   restent déterminés côté serveur.
 *
 * Sécurité et comportement :
 * - les identifiants sont encodés comme segments URL;
 * - le client HTTP partagé transmet le cookie de session, normalise les
 *   erreurs RFC 9457 et ajoute une clé `Idempotency-Key` aux mutations;
 * - les secrets de connexion ne sont jamais retournés par les contrats;
 *   `removeSecret` demande seulement leur révocation côté serveur;
 * - les échanges et événements entrants sont exposés en lecture seule;
 *   la façade ne transforme pas et ne renvoie pas de payload sensible.
 *
 * Dépendances :
 * - `@/lib/api/client` pour l'authentification, les timeouts, l'idempotence
 *   et la normalisation des erreurs HTTP;
 * - `@workspace/contracts` pour les paramètres, corps et réponses OpenAPI.
 *
 * Ressources DB : aucune connexion directe depuis le navigateur.
 * API : `/v1/integrations/*`.
 *
 * @module features/integrations/api
 */
import { http } from '@/lib/api/client';

import type {
  CapabilitiesControllerCreateBody,
  CapabilitiesControllerCreatePathParams,
  CapabilitiesControllerCreateResponse,
  CapabilitiesControllerDeletePathParams,
  CapabilitiesControllerFindByIdPathParams,
  CapabilitiesControllerFindByIdResponse,
  CapabilitiesControllerFindForConnectionPathParams,
  CapabilitiesControllerFindForConnectionResponse,
  CapabilitiesControllerListForConnectionPathParams,
  CapabilitiesControllerListForConnectionQuery,
  CapabilitiesControllerListForConnectionResponse,
  CapabilitiesControllerListQuery,
  CapabilitiesControllerListResponse,
  CapabilitiesControllerUpdateBody,
  CapabilitiesControllerUpdatePathParams,
  CapabilitiesControllerUpdateResponse,
  CapabilityTypesControllerFindByCodePathParams,
  CapabilityTypesControllerFindByCodeResponse,
  CapabilityTypesControllerListQuery,
  CapabilityTypesControllerListResponse,
  ConnectionsControllerCreateBody,
  ConnectionsControllerCreatePathParams,
  ConnectionsControllerCreateResponse,
  ConnectionsControllerDeletePathParams,
  ConnectionsControllerFindByIdPathParams,
  ConnectionsControllerFindByIdResponse,
  ConnectionsControllerFindForProviderPathParams,
  ConnectionsControllerFindForProviderResponse,
  ConnectionsControllerListForProviderPathParams,
  ConnectionsControllerListForProviderQuery,
  ConnectionsControllerListForProviderResponse,
  ConnectionsControllerListQuery,
  ConnectionsControllerListResponse,
  ConnectionsControllerRemoveSecretPathParams,
  ConnectionsControllerUpdateBody,
  ConnectionsControllerUpdatePathParams,
  ConnectionsControllerUpdateResponse,
  ExchangesControllerFindByIdPathParams,
  ExchangesControllerFindByIdResponse,
  ExchangesControllerFindForConnectionPathParams,
  ExchangesControllerFindForConnectionResponse,
  ExchangesControllerListForConnectionPathParams,
  ExchangesControllerListForConnectionQuery,
  ExchangesControllerListForConnectionResponse,
  ExchangesControllerListQuery,
  ExchangesControllerListResponse,
  InboundEventsControllerFindByIdPathParams,
  InboundEventsControllerFindByIdResponse,
  InboundEventsControllerFindForConnectionPathParams,
  InboundEventsControllerFindForConnectionResponse,
  InboundEventsControllerListForConnectionPathParams,
  InboundEventsControllerListForConnectionQuery,
  InboundEventsControllerListForConnectionResponse,
  InboundEventsControllerListQuery,
  InboundEventsControllerListResponse,
  IntegrationHealthControllerFindByCapabilityIdPathParams,
  IntegrationHealthControllerFindByCapabilityIdResponse,
  IntegrationHealthControllerListQuery,
  IntegrationHealthControllerListResponse,
  OrganizationIntegrationRoutesControllerCreateBody,
  OrganizationIntegrationRoutesControllerCreateResponse,
  OrganizationIntegrationRoutesControllerDeletePathParams,
  OrganizationIntegrationRoutesControllerFindByIdPathParams,
  OrganizationIntegrationRoutesControllerFindByIdResponse,
  OrganizationIntegrationRoutesControllerListQuery,
  OrganizationIntegrationRoutesControllerListResponse,
  OrganizationIntegrationRoutesControllerUpdateBody,
  OrganizationIntegrationRoutesControllerUpdatePathParams,
  OrganizationIntegrationRoutesControllerUpdateResponse,
  PlatformIntegrationRoutesControllerCreateBody,
  PlatformIntegrationRoutesControllerCreateResponse,
  PlatformIntegrationRoutesControllerDeletePathParams,
  PlatformIntegrationRoutesControllerFindByIdPathParams,
  PlatformIntegrationRoutesControllerFindByIdResponse,
  PlatformIntegrationRoutesControllerListQuery,
  PlatformIntegrationRoutesControllerListResponse,
  PlatformIntegrationRoutesControllerUpdateBody,
  PlatformIntegrationRoutesControllerUpdatePathParams,
  PlatformIntegrationRoutesControllerUpdateResponse,
  PlatformIntegrationSubscriptionsControllerFindByIdPathParams,
  PlatformIntegrationSubscriptionsControllerFindByIdResponse,
  PlatformIntegrationSubscriptionsControllerListQuery,
  PlatformIntegrationSubscriptionsControllerListResponse,
  PlansControllerCreateBody,
  PlansControllerCreatePathParams,
  PlansControllerCreateResponse,
  PlansControllerDeletePathParams,
  PlansControllerFindForProviderPathParams,
  PlansControllerFindForProviderResponse,
  PlansControllerListForProviderPathParams,
  PlansControllerListForProviderQuery,
  PlansControllerListForProviderResponse,
  PlansControllerListQuery,
  PlansControllerListResponse,
  PlansControllerUpdateBody,
  PlansControllerUpdatePathParams,
  PlansControllerUpdateResponse,
  ProvidersControllerCreateBody,
  ProvidersControllerCreateResponse,
  ProvidersControllerDeletePathParams,
  ProvidersControllerFindByIdPathParams,
  ProvidersControllerFindByIdResponse,
  ProvidersControllerListQuery,
  ProvidersControllerListResponse,
  ProvidersControllerUpdateBody,
  ProvidersControllerUpdatePathParams,
  ProvidersControllerUpdateResponse,
  SubscriptionsControllerFindByIdPathParams,
  SubscriptionsControllerFindByIdResponse,
  SubscriptionsControllerListQuery,
  SubscriptionsControllerListResponse,
  SubscriptionsControllerCancelPathParams,
  SubscriptionsControllerCancelResponse,
  SubscriptionsControllerCreateBody,
  SubscriptionsControllerCreateResponse,
  SubscriptionsControllerStartCheckoutBody,
  SubscriptionsControllerStartCheckoutPathParams,
  SubscriptionsControllerStartCheckoutResponse,
  SubscriptionsControllerUpdateBody,
  SubscriptionsControllerUpdatePathParams,
  SubscriptionsControllerUpdateResponse,
} from '@workspace/contracts';

/**
 * Racines HTTP des contrôleurs d'intégration.
 *
 * Les fonctions de chemin encodent chaque identifiant de façon indépendante,
 * sans convertir les identifiants opaques ni exposer de secrets.
 */
export const INTEGRATIONS_BACKEND = {
  providers: {
    collection: '/v1/integrations/providers',
    byId: (providerId: string) => `/v1/integrations/providers/${encodeURIComponent(providerId)}`,
  },
  capabilityTypes: {
    collection: '/v1/integrations/capability-types',
    byCode: (code: string) => `/v1/integrations/capability-types/${encodeURIComponent(code)}`,
  },
  connections: {
    collection: '/v1/integrations/connections',
    byId: (connectionId: string) =>
      `/v1/integrations/connections/${encodeURIComponent(connectionId)}`,
    forProvider: (providerId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/connections`,
    forProviderById: (providerId: string, connectionId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/connections/${encodeURIComponent(connectionId)}`,
    secret: (providerId: string, connectionId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/connections/${encodeURIComponent(connectionId)}/secret`,
  },
  capabilities: {
    collection: '/v1/integrations/capabilities',
    byId: (capabilityId: string) =>
      `/v1/integrations/capabilities/${encodeURIComponent(capabilityId)}`,
    forConnection: (providerId: string, connectionId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/connections/${encodeURIComponent(connectionId)}/capabilities`,
    forConnectionById: (providerId: string, connectionId: string, capabilityId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/connections/${encodeURIComponent(connectionId)}/capabilities/${encodeURIComponent(capabilityId)}`,
  },
  plans: {
    collection: '/v1/integrations/plans',
    forProvider: (providerId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/plans`,
    forProviderById: (providerId: string, planId: string) =>
      `/v1/integrations/providers/${encodeURIComponent(providerId)}/plans/${encodeURIComponent(planId)}`,
  },
  health: {
    collection: '/v1/integrations/health',
    byCapabilityId: (capabilityId: string) =>
      `/v1/integrations/health/${encodeURIComponent(capabilityId)}`,
  },
  routes: {
    platform: {
      collection: '/v1/integrations/routes',
      byId: (routeId: string) => `/v1/integrations/routes/${encodeURIComponent(routeId)}`,
    },
    organization: {
      collection: '/v1/integrations/organization/routes',
      byId: (routeId: string) =>
        `/v1/integrations/organization/routes/${encodeURIComponent(routeId)}`,
    },
  },
  exchanges: {
    collection: '/v1/integrations/exchanges',
    byId: (exchangeId: string) => `/v1/integrations/exchanges/${encodeURIComponent(exchangeId)}`,
    forConnection: (connectionId: string) =>
      `/v1/integrations/connections/${encodeURIComponent(connectionId)}/exchanges`,
    forConnectionById: (connectionId: string, exchangeId: string) =>
      `/v1/integrations/connections/${encodeURIComponent(connectionId)}/exchanges/${encodeURIComponent(exchangeId)}`,
  },
  inboundEvents: {
    collection: '/v1/integrations/inbound-events',
    byId: (eventId: string) => `/v1/integrations/inbound-events/${encodeURIComponent(eventId)}`,
    forConnection: (connectionId: string) =>
      `/v1/integrations/connections/${encodeURIComponent(connectionId)}/inbound-events`,
    forConnectionById: (connectionId: string, eventId: string) =>
      `/v1/integrations/connections/${encodeURIComponent(connectionId)}/inbound-events/${encodeURIComponent(eventId)}`,
  },
  subscriptions: {
    platform: {
      collection: '/v1/integrations/subscriptions',
      byId: (id: string) => `/v1/integrations/subscriptions/${encodeURIComponent(id)}`,
    },
    organization: {
      collection: '/v1/integrations/organization/subscriptions',
      byId: (id: string) => `/v1/integrations/organization/subscriptions/${encodeURIComponent(id)}`,
      checkout: (id: string) =>
        `/v1/integrations/organization/subscriptions/${encodeURIComponent(id)}/checkout`,
    },
  },
} as const;

/**
 * Paramètres communs des mutations d'intégration.
 *
 * Le client HTTP génère une clé d'idempotence si le call site n'en fournit
 * pas; une clé explicite doit rester stable uniquement lors d'une reprise de
 * la même opération logique.
 */
export interface IntegrationMutationOptions {
  /** Clé facultative réutilisable lors de la reprise de la même commande. */
  idempotencyKey?: string;
}

/**
 * Appels HTTP typés des ressources d'intégration exposées par l'API.
 *
 * Les opérations plateforme, organisationnelles, journaux et santé sont
 * séparées pour rendre leur portée explicite au call site. Une liste renvoie
 * la page OpenAPI reçue : la façade n'agrège pas les curseurs et ne masque pas
 * les erreurs.
 */
export const integrationApi = {
  /** Catalogue global des fournisseurs d'intégration. */
  providers: {
    /** Liste les fournisseurs avec les filtres et le curseur OpenAPI. */
    list(query: ProvidersControllerListQuery = {}): Promise<ProvidersControllerListResponse> {
      return http.get<ProvidersControllerListResponse>(INTEGRATIONS_BACKEND.providers.collection, {
        query: { ...query },
      });
    },

    /** Lit un fournisseur plateforme par UUID. */
    getById(
      providerId: ProvidersControllerFindByIdPathParams['providerId'],
    ): Promise<ProvidersControllerFindByIdResponse> {
      return http.get<ProvidersControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.providers.byId(providerId),
      );
    },

    /** Crée une entrée dans le catalogue global. */
    create(
      body: ProvidersControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<ProvidersControllerCreateResponse> {
      return http.post<ProvidersControllerCreateResponse>(
        INTEGRATIONS_BACKEND.providers.collection,
        body,
        options,
      );
    },

    /** Modifie les métadonnées éditables d'un fournisseur. */
    update(
      providerId: ProvidersControllerUpdatePathParams['providerId'],
      body: ProvidersControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<ProvidersControllerUpdateResponse> {
      return http.patch<ProvidersControllerUpdateResponse>(
        INTEGRATIONS_BACKEND.providers.byId(providerId),
        body,
        options,
      );
    },

    /** Supprime un fournisseur seulement si les contraintes backend l'autorisent. */
    delete(
      providerId: ProvidersControllerDeletePathParams['providerId'],
      options: IntegrationMutationOptions = {},
    ): Promise<void> {
      return http.delete<void>(INTEGRATIONS_BACKEND.providers.byId(providerId), options);
    },
  },

  /**
   * Référentiel global des types de capacité.
   *
   * L'API est strictement en lecture seule : les types sont gérés par les
   * migrations et seeds, aucune mutation frontend n'est définie.
   */
  capabilityTypes: {
    /** Liste les types de capacité filtrés et paginés. */
    list(
      query: CapabilityTypesControllerListQuery = {},
    ): Promise<CapabilityTypesControllerListResponse> {
      return http.get<CapabilityTypesControllerListResponse>(
        INTEGRATIONS_BACKEND.capabilityTypes.collection,
        { query: { ...query } },
      );
    },

    /** Lit la définition d'un type à partir de son code stable. */
    getByCode(
      code: CapabilityTypesControllerFindByCodePathParams['code'],
    ): Promise<CapabilityTypesControllerFindByCodeResponse> {
      return http.get<CapabilityTypesControllerFindByCodeResponse>(
        INTEGRATIONS_BACKEND.capabilityTypes.byCode(code),
      );
    },
  },

  /**
   * Connexions plateforme, toujours rattachées à un fournisseur.
   *
   * Les endpoints globaux servent à la découverte; les opérations d'écriture
   * et les vues parentes conservent le `providerId` dans leur chemin.
   */
  connections: {
    /** Liste les connexions plateforme selon les filtres fournis. */
    list(query: ConnectionsControllerListQuery = {}): Promise<ConnectionsControllerListResponse> {
      return http.get<ConnectionsControllerListResponse>(
        INTEGRATIONS_BACKEND.connections.collection,
        { query: { ...query } },
      );
    },

    /** Lit une connexion plateforme à partir de son UUID global. */
    getById(
      connectionId: ConnectionsControllerFindByIdPathParams['connectionId'],
    ): Promise<ConnectionsControllerFindByIdResponse> {
      return http.get<ConnectionsControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.connections.byId(connectionId),
      );
    },

    /** Liste les connexions rattachées au fournisseur parent. */
    listForProvider(
      providerId: ConnectionsControllerListForProviderPathParams['providerId'],
      query: ConnectionsControllerListForProviderQuery = {},
    ): Promise<ConnectionsControllerListForProviderResponse> {
      return http.get<ConnectionsControllerListForProviderResponse>(
        INTEGRATIONS_BACKEND.connections.forProvider(providerId),
        { query: { ...query } },
      );
    },

    /** Lit une connexion en vérifiant côté serveur son fournisseur parent. */
    getForProvider(
      providerId: ConnectionsControllerFindForProviderPathParams['providerId'],
      connectionId: ConnectionsControllerFindForProviderPathParams['connectionId'],
    ): Promise<ConnectionsControllerFindForProviderResponse> {
      return http.get<ConnectionsControllerFindForProviderResponse>(
        INTEGRATIONS_BACKEND.connections.forProviderById(providerId, connectionId),
      );
    },

    /** Crée une connexion sous le fournisseur plateforme indiqué. */
    create(
      providerId: ConnectionsControllerCreatePathParams['providerId'],
      body: ConnectionsControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<ConnectionsControllerCreateResponse> {
      return http.post<ConnectionsControllerCreateResponse>(
        INTEGRATIONS_BACKEND.connections.forProvider(providerId),
        body,
        options,
      );
    },

    /** Modifie les métadonnées de connexion sans retourner de secret. */
    update(
      providerId: ConnectionsControllerUpdatePathParams['providerId'],
      connectionId: ConnectionsControllerUpdatePathParams['connectionId'],
      body: ConnectionsControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<ConnectionsControllerUpdateResponse> {
      return http.patch<ConnectionsControllerUpdateResponse>(
        INTEGRATIONS_BACKEND.connections.forProviderById(providerId, connectionId),
        body,
        options,
      );
    },

    /** Révoque côté serveur le secret associé; aucune valeur secrète n'est envoyée. */
    removeSecret(
      providerId: ConnectionsControllerRemoveSecretPathParams['providerId'],
      connectionId: ConnectionsControllerRemoveSecretPathParams['connectionId'],
      options: IntegrationMutationOptions = {},
    ): Promise<void> {
      return http.delete<void>(
        INTEGRATIONS_BACKEND.connections.secret(providerId, connectionId),
        options,
      );
    },

    /** Supprime une connexion si ses références et son secret le permettent. */
    delete(
      providerId: ConnectionsControllerDeletePathParams['providerId'],
      connectionId: ConnectionsControllerDeletePathParams['connectionId'],
      options: IntegrationMutationOptions = {},
    ): Promise<void> {
      return http.delete<void>(
        INTEGRATIONS_BACKEND.connections.forProviderById(providerId, connectionId),
        options,
      );
    },
  },

  /**
   * Capacités activées pour les connexions plateforme.
   *
   * Une capacité appartient à une connexion; les méthodes imbriquées
   * conservent fournisseur et connexion dans leurs chemins.
   */
  capabilities: {
    /** Recherche des capacités par connexion, fournisseur ou statut. */
    list(query: CapabilitiesControllerListQuery = {}): Promise<CapabilitiesControllerListResponse> {
      return http.get<CapabilitiesControllerListResponse>(
        INTEGRATIONS_BACKEND.capabilities.collection,
        { query: { ...query } },
      );
    },

    /** Lit une capacité par UUID depuis l'index plateforme. */
    getById(
      capabilityId: CapabilitiesControllerFindByIdPathParams['capabilityId'],
    ): Promise<CapabilitiesControllerFindByIdResponse> {
      return http.get<CapabilitiesControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.capabilities.byId(capabilityId),
      );
    },

    /** Liste les capacités d'une connexion et de son fournisseur. */
    listForConnection(
      providerId: CapabilitiesControllerListForConnectionPathParams['providerId'],
      connectionId: CapabilitiesControllerListForConnectionPathParams['connectionId'],
      query: CapabilitiesControllerListForConnectionQuery = {},
    ): Promise<CapabilitiesControllerListForConnectionResponse> {
      return http.get<CapabilitiesControllerListForConnectionResponse>(
        INTEGRATIONS_BACKEND.capabilities.forConnection(providerId, connectionId),
        { query: { ...query } },
      );
    },

    /** Lit une capacité après vérification de ses deux parents. */
    getForConnection(
      providerId: CapabilitiesControllerFindForConnectionPathParams['providerId'],
      connectionId: CapabilitiesControllerFindForConnectionPathParams['connectionId'],
      capabilityId: CapabilitiesControllerFindForConnectionPathParams['capabilityId'],
    ): Promise<CapabilitiesControllerFindForConnectionResponse> {
      return http.get<CapabilitiesControllerFindForConnectionResponse>(
        INTEGRATIONS_BACKEND.capabilities.forConnectionById(providerId, connectionId, capabilityId),
      );
    },

    /** Active ou configure une capacité sur la connexion indiquée. */
    create(
      providerId: CapabilitiesControllerCreatePathParams['providerId'],
      connectionId: CapabilitiesControllerCreatePathParams['connectionId'],
      body: CapabilitiesControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<CapabilitiesControllerCreateResponse> {
      return http.post<CapabilitiesControllerCreateResponse>(
        INTEGRATIONS_BACKEND.capabilities.forConnection(providerId, connectionId),
        body,
        options,
      );
    },

    /** Modifie la configuration d'une capacité existante. */
    update(
      providerId: CapabilitiesControllerUpdatePathParams['providerId'],
      connectionId: CapabilitiesControllerUpdatePathParams['connectionId'],
      capabilityId: CapabilitiesControllerUpdatePathParams['capabilityId'],
      body: CapabilitiesControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<CapabilitiesControllerUpdateResponse> {
      return http.patch<CapabilitiesControllerUpdateResponse>(
        INTEGRATIONS_BACKEND.capabilities.forConnectionById(providerId, connectionId, capabilityId),
        body,
        options,
      );
    },

    /** Supprime ou désactive la capacité selon le contrat du contrôleur. */
    delete(
      providerId: CapabilitiesControllerDeletePathParams['providerId'],
      connectionId: CapabilitiesControllerDeletePathParams['connectionId'],
      capabilityId: CapabilitiesControllerDeletePathParams['capabilityId'],
      options: IntegrationMutationOptions = {},
    ): Promise<void> {
      return http.delete<void>(
        INTEGRATIONS_BACKEND.capabilities.forConnectionById(providerId, connectionId, capabilityId),
        options,
      );
    },
  },

  /** Plans tarifaires globaux, toujours associés à un fournisseur. */
  plans: {
    /** Liste les plans selon fournisseur, activation et pagination. */
    list(query: PlansControllerListQuery = {}): Promise<PlansControllerListResponse> {
      return http.get<PlansControllerListResponse>(INTEGRATIONS_BACKEND.plans.collection, {
        query: { ...query },
      });
    },

    /** Liste les plans du fournisseur parent. */
    listForProvider(
      providerId: PlansControllerListForProviderPathParams['providerId'],
      query: PlansControllerListForProviderQuery = {},
    ): Promise<PlansControllerListForProviderResponse> {
      return http.get<PlansControllerListForProviderResponse>(
        INTEGRATIONS_BACKEND.plans.forProvider(providerId),
        { query: { ...query } },
      );
    },

    /** Lit un plan rattaché au fournisseur indiqué. */
    getForProvider(
      providerId: PlansControllerFindForProviderPathParams['providerId'],
      planId: PlansControllerFindForProviderPathParams['planId'],
    ): Promise<PlansControllerFindForProviderResponse> {
      return http.get<PlansControllerFindForProviderResponse>(
        INTEGRATIONS_BACKEND.plans.forProviderById(providerId, planId),
      );
    },

    /** Crée un plan sous le fournisseur indiqué. */
    create(
      providerId: PlansControllerCreatePathParams['providerId'],
      body: PlansControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<PlansControllerCreateResponse> {
      return http.post<PlansControllerCreateResponse>(
        INTEGRATIONS_BACKEND.plans.forProvider(providerId),
        body,
        options,
      );
    },

    /** Modifie un plan sans déplacer son rattachement fournisseur. */
    update(
      providerId: PlansControllerUpdatePathParams['providerId'],
      planId: PlansControllerUpdatePathParams['planId'],
      body: PlansControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<PlansControllerUpdateResponse> {
      return http.patch<PlansControllerUpdateResponse>(
        INTEGRATIONS_BACKEND.plans.forProviderById(providerId, planId),
        body,
        options,
      );
    },

    /** Supprime un plan si aucune contrainte métier ou relation ne l'interdit. */
    delete(
      providerId: PlansControllerDeletePathParams['providerId'],
      planId: PlansControllerDeletePathParams['planId'],
      options: IntegrationMutationOptions = {},
    ): Promise<void> {
      return http.delete<void>(
        INTEGRATIONS_BACKEND.plans.forProviderById(providerId, planId),
        options,
      );
    },
  },

  /**
   * État de santé calculé des capacités, consultable par la plateforme.
   *
   * L'absence d'une ligne de santé reste une réponse backend normale; la
   * façade ne fabrique pas d'état par défaut.
   */
  health: {
    /** Liste les états de santé filtrés par fournisseur, connexion ou statut. */
    list(
      query: IntegrationHealthControllerListQuery = {},
    ): Promise<IntegrationHealthControllerListResponse> {
      return http.get<IntegrationHealthControllerListResponse>(
        INTEGRATIONS_BACKEND.health.collection,
        {
          query: { ...query },
        },
      );
    },

    /** Lit la santé calculée d'une capacité par son identifiant. */
    getByCapabilityId(
      capabilityId: IntegrationHealthControllerFindByCapabilityIdPathParams['capabilityId'],
    ): Promise<IntegrationHealthControllerFindByCapabilityIdResponse> {
      return http.get<IntegrationHealthControllerFindByCapabilityIdResponse>(
        INTEGRATIONS_BACKEND.health.byCapabilityId(capabilityId),
      );
    },
  },

  /**
   * Routes de routage plateforme/pays et organisationnelles.
   *
   * Les deux portées ont des DTO distincts et des chemins distincts; la
   * façade ne permet pas de modifier une route d'une autre portée.
   */
  routes: {
    platform: {
      /** Liste les routes plateforme et pays avec les filtres déclarés. */
      list(
        query: PlatformIntegrationRoutesControllerListQuery = {},
      ): Promise<PlatformIntegrationRoutesControllerListResponse> {
        return http.get<PlatformIntegrationRoutesControllerListResponse>(
          INTEGRATIONS_BACKEND.routes.platform.collection,
          { query: { ...query } },
        );
      },

      /** Lit une route gérée par la plateforme. */
      getById(
        routeId: PlatformIntegrationRoutesControllerFindByIdPathParams['id'],
      ): Promise<PlatformIntegrationRoutesControllerFindByIdResponse> {
        return http.get<PlatformIntegrationRoutesControllerFindByIdResponse>(
          INTEGRATIONS_BACKEND.routes.platform.byId(routeId),
        );
      },

      /** Crée une route de portée plateforme ou pays selon le DTO OpenAPI. */
      create(
        body: PlatformIntegrationRoutesControllerCreateBody,
        options: IntegrationMutationOptions = {},
      ): Promise<PlatformIntegrationRoutesControllerCreateResponse> {
        return http.post<PlatformIntegrationRoutesControllerCreateResponse>(
          INTEGRATIONS_BACKEND.routes.platform.collection,
          body,
          options,
        );
      },

      /** Met à jour une route plateforme ou pays existante. */
      update(
        routeId: PlatformIntegrationRoutesControllerUpdatePathParams['id'],
        body: PlatformIntegrationRoutesControllerUpdateBody,
        options: IntegrationMutationOptions = {},
      ): Promise<PlatformIntegrationRoutesControllerUpdateResponse> {
        return http.patch<PlatformIntegrationRoutesControllerUpdateResponse>(
          INTEGRATIONS_BACKEND.routes.platform.byId(routeId),
          body,
          options,
        );
      },

      /** Supprime une route plateforme ou pays si elle n'est plus référencée. */
      delete(
        routeId: PlatformIntegrationRoutesControllerDeletePathParams['id'],
        options: IntegrationMutationOptions = {},
      ): Promise<void> {
        return http.delete<void>(INTEGRATIONS_BACKEND.routes.platform.byId(routeId), options);
      },
    },

    organization: {
      /**
       * Liste les routes du tenant actif.
       *
       * Aucun identifiant tenant n'est accepté : l'API utilise le contexte de
       * session et filtre strictement les lignes `route_scope=organization`.
       */
      list(
        query: OrganizationIntegrationRoutesControllerListQuery = {},
      ): Promise<OrganizationIntegrationRoutesControllerListResponse> {
        return http.get<OrganizationIntegrationRoutesControllerListResponse>(
          INTEGRATIONS_BACKEND.routes.organization.collection,
          { query: { ...query } },
        );
      },

      /** Lit une route uniquement si elle appartient à l'organisation active. */
      getById(
        routeId: OrganizationIntegrationRoutesControllerFindByIdPathParams['id'],
      ): Promise<OrganizationIntegrationRoutesControllerFindByIdResponse> {
        return http.get<OrganizationIntegrationRoutesControllerFindByIdResponse>(
          INTEGRATIONS_BACKEND.routes.organization.byId(routeId),
        );
      },

      /** Crée une route organisationnelle; le DTO ne choisit pas le tenant. */
      create(
        body: OrganizationIntegrationRoutesControllerCreateBody,
        options: IntegrationMutationOptions = {},
      ): Promise<OrganizationIntegrationRoutesControllerCreateResponse> {
        return http.post<OrganizationIntegrationRoutesControllerCreateResponse>(
          INTEGRATIONS_BACKEND.routes.organization.collection,
          body,
          options,
        );
      },

      /** Modifie une route appartenant au tenant de session. */
      update(
        routeId: OrganizationIntegrationRoutesControllerUpdatePathParams['id'],
        body: OrganizationIntegrationRoutesControllerUpdateBody,
        options: IntegrationMutationOptions = {},
      ): Promise<OrganizationIntegrationRoutesControllerUpdateResponse> {
        return http.patch<OrganizationIntegrationRoutesControllerUpdateResponse>(
          INTEGRATIONS_BACKEND.routes.organization.byId(routeId),
          body,
          options,
        );
      },

      /** Supprime une route organisationnelle si les contraintes l'autorisent. */
      delete(
        routeId: OrganizationIntegrationRoutesControllerDeletePathParams['id'],
        options: IntegrationMutationOptions = {},
      ): Promise<void> {
        return http.delete<void>(INTEGRATIONS_BACKEND.routes.organization.byId(routeId), options);
      },
    },
  },

  /** Journaux append-only des échanges, strictement en lecture seule. */
  exchanges: {
    /** Liste les échanges plateforme avec filtres et curseur. */
    list(query: ExchangesControllerListQuery = {}): Promise<ExchangesControllerListResponse> {
      return http.get<ExchangesControllerListResponse>(INTEGRATIONS_BACKEND.exchanges.collection, {
        query: { ...query },
      });
    },

    /** Lit un échange depuis l'index plateforme. */
    getById(
      exchangeId: ExchangesControllerFindByIdPathParams['exchangeId'],
    ): Promise<ExchangesControllerFindByIdResponse> {
      return http.get<ExchangesControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.exchanges.byId(exchangeId),
      );
    },

    /** Liste les échanges d'une connexion précise. */
    listForConnection(
      connectionId: ExchangesControllerListForConnectionPathParams['connectionId'],
      query: ExchangesControllerListForConnectionQuery = {},
    ): Promise<ExchangesControllerListForConnectionResponse> {
      return http.get<ExchangesControllerListForConnectionResponse>(
        INTEGRATIONS_BACKEND.exchanges.forConnection(connectionId),
        { query: { ...query } },
      );
    },

    /** Lit un échange en vérifiant son rattachement à la connexion parente. */
    getForConnection(
      connectionId: ExchangesControllerFindForConnectionPathParams['connectionId'],
      exchangeId: ExchangesControllerFindForConnectionPathParams['exchangeId'],
    ): Promise<ExchangesControllerFindForConnectionResponse> {
      return http.get<ExchangesControllerFindForConnectionResponse>(
        INTEGRATIONS_BACKEND.exchanges.forConnectionById(connectionId, exchangeId),
      );
    },
  },

  /**
   * Événements entrants et résultats de traitement, en lecture seule.
   *
   * Le backend contrôle les champs exposés et masque les payloads sensibles;
   * la façade retourne uniquement les DTO OpenAPI sans les enrichir.
   */
  inboundEvents: {
    /** Liste les événements entrants plateforme sans exposer de payload brut. */
    list(
      query: InboundEventsControllerListQuery = {},
    ): Promise<InboundEventsControllerListResponse> {
      return http.get<InboundEventsControllerListResponse>(
        INTEGRATIONS_BACKEND.inboundEvents.collection,
        { query: { ...query } },
      );
    },

    /** Lit un événement depuis l'index plateforme. */
    getById(
      eventId: InboundEventsControllerFindByIdPathParams['eventId'],
    ): Promise<InboundEventsControllerFindByIdResponse> {
      return http.get<InboundEventsControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.inboundEvents.byId(eventId),
      );
    },

    /** Liste les événements entrants d'une connexion. */
    listForConnection(
      connectionId: InboundEventsControllerListForConnectionPathParams['connectionId'],
      query: InboundEventsControllerListForConnectionQuery = {},
    ): Promise<InboundEventsControllerListForConnectionResponse> {
      return http.get<InboundEventsControllerListForConnectionResponse>(
        INTEGRATIONS_BACKEND.inboundEvents.forConnection(connectionId),
        { query: { ...query } },
      );
    },

    /** Lit un événement en vérifiant son rattachement à la connexion parente. */
    getForConnection(
      connectionId: InboundEventsControllerFindForConnectionPathParams['connectionId'],
      eventId: InboundEventsControllerFindForConnectionPathParams['eventId'],
    ): Promise<InboundEventsControllerFindForConnectionResponse> {
      return http.get<InboundEventsControllerFindForConnectionResponse>(
        INTEGRATIONS_BACKEND.inboundEvents.forConnectionById(connectionId, eventId),
      );
    },
  },

  /** Souscriptions organisationnelles modifiables et consultations plateforme. */
  subscriptions: {
    /** Liste les souscriptions de la plateforme, filtrables par organisation. */
    listPlatform(
      query: PlatformIntegrationSubscriptionsControllerListQuery = {},
    ): Promise<PlatformIntegrationSubscriptionsControllerListResponse> {
      return http.get<PlatformIntegrationSubscriptionsControllerListResponse>(
        INTEGRATIONS_BACKEND.subscriptions.platform.collection,
        { query: { ...query } },
      );
    },

    /** Lit une souscription dans la vue plateforme. */
    getPlatformById(
      id: PlatformIntegrationSubscriptionsControllerFindByIdPathParams['id'],
    ): Promise<PlatformIntegrationSubscriptionsControllerFindByIdResponse> {
      return http.get<PlatformIntegrationSubscriptionsControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.subscriptions.platform.byId(id),
      );
    },

    /**
     * Liste les souscriptions du tenant dérivé de la session.
     *
     * Cette méthode ne prend volontairement aucun `organizationId`.
     */
    listForOrganization(
      query: SubscriptionsControllerListQuery = {},
    ): Promise<SubscriptionsControllerListResponse> {
      return http.get<SubscriptionsControllerListResponse>(
        INTEGRATIONS_BACKEND.subscriptions.organization.collection,
        { query: { ...query } },
      );
    },

    /** Lit une souscription visible par l'organisation active uniquement. */
    getForOrganizationById(
      id: SubscriptionsControllerFindByIdPathParams['id'],
    ): Promise<SubscriptionsControllerFindByIdResponse> {
      return http.get<SubscriptionsControllerFindByIdResponse>(
        INTEGRATIONS_BACKEND.subscriptions.organization.byId(id),
      );
    },

    /**
     * Crée une demande de souscription au plan choisi.
     *
     * L’organisation active, le fournisseur et le tarif sont dérivés côté
     * serveur; une clé idempotente est ajoutée par le client partagé.
     */
    createForOrganization(
      body: SubscriptionsControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<SubscriptionsControllerCreateResponse> {
      return http.post<SubscriptionsControllerCreateResponse>(
        INTEGRATIONS_BACKEND.subscriptions.organization.collection,
        body,
        options,
      );
    },

    /**
     * Modifie le plan d’une souscription pending, avant toute charge.
     *
     * @param id UUID de la souscription tenant.
     * @param body Nouveau plan actif du même fournisseur.
     * @param options Options d’idempotence de la mutation.
     * @returns Projection courante après changement de plan.
     */
    updateForOrganization(
      id: SubscriptionsControllerUpdatePathParams['id'],
      body: SubscriptionsControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ): Promise<SubscriptionsControllerUpdateResponse> {
      return http.patch<SubscriptionsControllerUpdateResponse>(
        INTEGRATIONS_BACKEND.subscriptions.organization.byId(id),
        body,
        options,
      );
    },

    /**
     * Annule la souscription de l’organisation active.
     *
     * @param id UUID de la souscription tenant.
     * @param options Options d’idempotence de la mutation.
     * @returns Projection annulée retournée par l’API.
     */
    cancelForOrganization(
      id: SubscriptionsControllerCancelPathParams['id'],
      options: IntegrationMutationOptions = {},
    ): Promise<SubscriptionsControllerCancelResponse> {
      return http.delete<SubscriptionsControllerCancelResponse>(
        INTEGRATIONS_BACKEND.subscriptions.organization.byId(id),
        options,
      );
    },

    /**
     * Démarre le checkout sécurisé et retourne une URL hébergée par NotchPay.
     *
     * @param id UUID de la souscription pending.
     * @param body Canal et coordonnées facultatives du payeur.
     * @param options Options d’idempotence du démarrage de paiement.
     * @returns Projection tenant et URL HTTPS ou `null` si aucun paiement n’est requis.
     */
    startCheckoutForOrganization(
      id: SubscriptionsControllerStartCheckoutPathParams['id'],
      body: SubscriptionsControllerStartCheckoutBody,
      options: IntegrationMutationOptions = {},
    ): Promise<SubscriptionsControllerStartCheckoutResponse> {
      return http.post<SubscriptionsControllerStartCheckoutResponse>(
        INTEGRATIONS_BACKEND.subscriptions.organization.checkout(id),
        body,
        options,
      );
    },
  },
} as const;

/** Type public de la façade d'appels HTTP Intégrations. */
export type IntegrationApi = typeof integrationApi;
