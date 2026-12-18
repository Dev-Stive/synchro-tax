/** Façade HTTP typée des ressources d'intégration. */
import { http } from '@/lib/api/client';
import type {
  ProvidersControllerListQuery,
  ProvidersControllerListResponse,
  ProvidersControllerFindByIdPathParams,
  ProvidersControllerFindByIdResponse,
  ProvidersControllerCreateBody,
  ProvidersControllerCreateResponse,
  ProvidersControllerUpdatePathParams,
  ProvidersControllerUpdateBody,
  ProvidersControllerUpdateResponse,
  ProvidersControllerDeletePathParams,
  CapabilityTypesControllerListQuery,
  CapabilityTypesControllerListResponse,
  CapabilityTypesControllerFindByCodePathParams,
  CapabilityTypesControllerFindByCodeResponse,
  ConnectionsControllerListQuery,
  ConnectionsControllerListResponse,
  ConnectionsControllerFindByIdPathParams,
  ConnectionsControllerFindByIdResponse,
  ConnectionsControllerFindForProviderPathParams,
  ConnectionsControllerFindForProviderResponse,
  ConnectionsControllerListForProviderPathParams,
  ConnectionsControllerListForProviderQuery,
  ConnectionsControllerListForProviderResponse,
  ConnectionsControllerCreatePathParams,
  ConnectionsControllerCreateBody,
  ConnectionsControllerCreateResponse,
  ConnectionsControllerUpdatePathParams,
  ConnectionsControllerUpdateBody,
  ConnectionsControllerUpdateResponse,
  ConnectionsControllerRemoveSecretPathParams,
  ConnectionsControllerDeletePathParams,
  CapabilitiesControllerListQuery,
  CapabilitiesControllerListResponse,
  CapabilitiesControllerFindByIdPathParams,
  CapabilitiesControllerFindByIdResponse,
  CapabilitiesControllerFindForConnectionPathParams,
  CapabilitiesControllerFindForConnectionResponse,
  CapabilitiesControllerListForConnectionPathParams,
  CapabilitiesControllerListForConnectionQuery,
  CapabilitiesControllerListForConnectionResponse,
  CapabilitiesControllerCreatePathParams,
  CapabilitiesControllerCreateBody,
  CapabilitiesControllerCreateResponse,
  CapabilitiesControllerUpdatePathParams,
  CapabilitiesControllerUpdateBody,
  CapabilitiesControllerUpdateResponse,
  CapabilitiesControllerDeletePathParams,
  PlansControllerListQuery,
  PlansControllerListResponse,
  PlansControllerListForProviderPathParams,
  PlansControllerListForProviderQuery,
  PlansControllerListForProviderResponse,
  PlansControllerFindForProviderPathParams,
  PlansControllerFindForProviderResponse,
  PlansControllerCreatePathParams,
  PlansControllerCreateBody,
  PlansControllerCreateResponse,
  PlansControllerUpdatePathParams,
  PlansControllerUpdateBody,
  PlansControllerUpdateResponse,
  PlansControllerDeletePathParams,
  IntegrationHealthControllerListQuery,
  IntegrationHealthControllerListResponse,
  IntegrationHealthControllerFindByCapabilityIdPathParams,
  IntegrationHealthControllerFindByCapabilityIdResponse,
  PlatformIntegrationRoutesControllerListQuery,
  PlatformIntegrationRoutesControllerListResponse,
  PlatformIntegrationRoutesControllerFindByIdPathParams,
  PlatformIntegrationRoutesControllerFindByIdResponse,
  PlatformIntegrationRoutesControllerCreateBody,
  PlatformIntegrationRoutesControllerCreateResponse,
  PlatformIntegrationRoutesControllerUpdatePathParams,
  PlatformIntegrationRoutesControllerUpdateBody,
  PlatformIntegrationRoutesControllerUpdateResponse,
  PlatformIntegrationRoutesControllerDeletePathParams,
  OrganizationIntegrationRoutesControllerListQuery,
  OrganizationIntegrationRoutesControllerListResponse,
  OrganizationIntegrationRoutesControllerFindByIdPathParams,
  OrganizationIntegrationRoutesControllerFindByIdResponse,
  OrganizationIntegrationRoutesControllerCreateBody,
  OrganizationIntegrationRoutesControllerCreateResponse,
  OrganizationIntegrationRoutesControllerUpdatePathParams,
  OrganizationIntegrationRoutesControllerUpdateBody,
  OrganizationIntegrationRoutesControllerUpdateResponse,
  OrganizationIntegrationRoutesControllerDeletePathParams,
  ExchangesControllerListQuery,
  ExchangesControllerListResponse,
  ExchangesControllerFindByIdPathParams,
  ExchangesControllerFindByIdResponse,
  ExchangesControllerListForConnectionQuery,
  ExchangesControllerListForConnectionResponse,
  ExchangesControllerListForConnectionPathParams,
  ExchangesControllerFindForConnectionPathParams,
  ExchangesControllerFindForConnectionResponse,
  InboundEventsControllerListQuery,
  InboundEventsControllerListResponse,
  InboundEventsControllerFindByIdPathParams,
  InboundEventsControllerFindByIdResponse,
  InboundEventsControllerListForConnectionQuery,
  InboundEventsControllerListForConnectionResponse,
  InboundEventsControllerListForConnectionPathParams,
  InboundEventsControllerFindForConnectionPathParams,
  InboundEventsControllerFindForConnectionResponse,
  PlatformIntegrationSubscriptionsControllerListQuery,
  PlatformIntegrationSubscriptionsControllerListResponse,
  PlatformIntegrationSubscriptionsControllerFindByIdPathParams,
  PlatformIntegrationSubscriptionsControllerFindByIdResponse,
  SubscriptionsControllerListQuery,
  SubscriptionsControllerListResponse,
  SubscriptionsControllerFindByIdPathParams,
  SubscriptionsControllerFindByIdResponse,
  SubscriptionsControllerCreateBody,
  SubscriptionsControllerCreateResponse,
  SubscriptionsControllerUpdatePathParams,
  SubscriptionsControllerUpdateBody,
  SubscriptionsControllerUpdateResponse,
  SubscriptionsControllerCancelPathParams,
  SubscriptionsControllerCancelResponse,
  SubscriptionsControllerStartCheckoutPathParams,
  SubscriptionsControllerStartCheckoutBody,
  SubscriptionsControllerStartCheckoutResponse,
} from '@workspace/contracts';

export interface IntegrationMutationOptions {
  idempotencyKey?: string;
}
const enc = (v: string) => encodeURIComponent(v);
const root = '/v1/integrations';
const resource = (name: string, id: string) => `${root}/${name}/${enc(id)}`;
export const integrationApi = {
  providers: {
    list: (query: ProvidersControllerListQuery = {}) =>
      http.get<ProvidersControllerListResponse>(`${root}/providers`, { query }),
    getById: (id: ProvidersControllerFindByIdPathParams['providerId']) =>
      http.get<ProvidersControllerFindByIdResponse>(resource('providers', id)),
    create: (body: ProvidersControllerCreateBody, options: IntegrationMutationOptions = {}) =>
      http.post<ProvidersControllerCreateResponse>(`${root}/providers`, body, options),
    update: (
      id: ProvidersControllerUpdatePathParams['providerId'],
      body: ProvidersControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ) => http.patch<ProvidersControllerUpdateResponse>(resource('providers', id), body, options),
    delete: (
      id: ProvidersControllerDeletePathParams['providerId'],
      options: IntegrationMutationOptions = {},
    ) => http.delete<void>(resource('providers', id), options),
  },
  capabilityTypes: {
    list: (query: CapabilityTypesControllerListQuery = {}) =>
      http.get<CapabilityTypesControllerListResponse>(`${root}/capability-types`, { query }),
    getByCode: (code: CapabilityTypesControllerFindByCodePathParams['code']) =>
      http.get<CapabilityTypesControllerFindByCodeResponse>(
        `${root}/capability-types/${enc(code)}`,
      ),
  },
  connections: {
    list: (query: ConnectionsControllerListQuery = {}) =>
      http.get<ConnectionsControllerListResponse>(`${root}/connections`, { query }),
    getById: (id: ConnectionsControllerFindByIdPathParams['connectionId']) =>
      http.get<ConnectionsControllerFindByIdResponse>(resource('connections', id)),
    listForProvider: (
      providerId: ConnectionsControllerListForProviderPathParams['providerId'],
      query: ConnectionsControllerListForProviderQuery = {},
    ) =>
      http.get<ConnectionsControllerListForProviderResponse>(
        `${root}/providers/${enc(providerId)}/connections`,
        { query },
      ),
    getForProvider: (
      providerId: ConnectionsControllerFindForProviderPathParams['providerId'],
      id: ConnectionsControllerFindForProviderPathParams['connectionId'],
    ) =>
      http.get<ConnectionsControllerFindForProviderResponse>(
        `${root}/providers/${enc(providerId)}/connections/${enc(id)}`,
      ),
    create: (
      providerId: ConnectionsControllerCreatePathParams['providerId'],
      body: ConnectionsControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.post<ConnectionsControllerCreateResponse>(
        `${root}/providers/${enc(providerId)}/connections`,
        body,
        options,
      ),
    update: (
      providerId: ConnectionsControllerUpdatePathParams['providerId'],
      id: ConnectionsControllerUpdatePathParams['connectionId'],
      body: ConnectionsControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.patch<ConnectionsControllerUpdateResponse>(
        `${root}/providers/${enc(providerId)}/connections/${enc(id)}`,
        body,
        options,
      ),
    removeSecret: (
      providerId: ConnectionsControllerRemoveSecretPathParams['providerId'],
      id: ConnectionsControllerRemoveSecretPathParams['connectionId'],
      options: IntegrationMutationOptions = {},
    ) =>
      http.delete<void>(
        `${root}/providers/${enc(providerId)}/connections/${enc(id)}/secret`,
        options,
      ),
    delete: (
      providerId: ConnectionsControllerDeletePathParams['providerId'],
      id: ConnectionsControllerDeletePathParams['connectionId'],
      options: IntegrationMutationOptions = {},
    ) => http.delete<void>(`${root}/providers/${enc(providerId)}/connections/${enc(id)}`, options),
  },
  capabilities: {
    list: (query: CapabilitiesControllerListQuery = {}) =>
      http.get<CapabilitiesControllerListResponse>(`${root}/capabilities`, { query }),
    getById: (id: CapabilitiesControllerFindByIdPathParams['capabilityId']) =>
      http.get<CapabilitiesControllerFindByIdResponse>(resource('capabilities', id)),
    listForConnection: (
      providerId: CapabilitiesControllerListForConnectionPathParams['providerId'],
      connectionId: CapabilitiesControllerListForConnectionPathParams['connectionId'],
      query: CapabilitiesControllerListForConnectionQuery = {},
    ) =>
      http.get<CapabilitiesControllerListForConnectionResponse>(
        `${root}/providers/${enc(providerId)}/connections/${enc(connectionId)}/capabilities`,
        { query },
      ),
    getForConnection: (
      providerId: CapabilitiesControllerFindForConnectionPathParams['providerId'],
      connectionId: CapabilitiesControllerFindForConnectionPathParams['connectionId'],
      id: CapabilitiesControllerFindForConnectionPathParams['capabilityId'],
    ) =>
      http.get<CapabilitiesControllerFindForConnectionResponse>(
        `${root}/providers/${enc(providerId)}/connections/${enc(connectionId)}/capabilities/${enc(id)}`,
      ),
    create: (
      providerId: CapabilitiesControllerCreatePathParams['providerId'],
      connectionId: CapabilitiesControllerCreatePathParams['connectionId'],
      body: CapabilitiesControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.post<CapabilitiesControllerCreateResponse>(
        `${root}/providers/${enc(providerId)}/connections/${enc(connectionId)}/capabilities`,
        body,
        options,
      ),
    update: (
      providerId: CapabilitiesControllerUpdatePathParams['providerId'],
      connectionId: CapabilitiesControllerUpdatePathParams['connectionId'],
      id: CapabilitiesControllerUpdatePathParams['capabilityId'],
      body: CapabilitiesControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.patch<CapabilitiesControllerUpdateResponse>(
        `${root}/providers/${enc(providerId)}/connections/${enc(connectionId)}/capabilities/${enc(id)}`,
        body,
        options,
      ),
    delete: (
      providerId: CapabilitiesControllerDeletePathParams['providerId'],
      connectionId: CapabilitiesControllerDeletePathParams['connectionId'],
      id: CapabilitiesControllerDeletePathParams['capabilityId'],
      options: IntegrationMutationOptions = {},
    ) =>
      http.delete<void>(
        `${root}/providers/${enc(providerId)}/connections/${enc(connectionId)}/capabilities/${enc(id)}`,
        options,
      ),
  },
  plans: {
    list: (query: PlansControllerListQuery = {}) =>
      http.get<PlansControllerListResponse>(`${root}/plans`, { query }),
    listForProvider: (
      providerId: PlansControllerListForProviderPathParams['providerId'],
      query: PlansControllerListForProviderQuery = {},
    ) =>
      http.get<PlansControllerListForProviderResponse>(
        `${root}/providers/${enc(providerId)}/plans`,
        { query },
      ),
    getForProvider: (
      providerId: PlansControllerFindForProviderPathParams['providerId'],
      id: PlansControllerFindForProviderPathParams['planId'],
    ) =>
      http.get<PlansControllerFindForProviderResponse>(
        `${root}/providers/${enc(providerId)}/plans/${enc(id)}`,
      ),
    create: (
      providerId: PlansControllerCreatePathParams['providerId'],
      body: PlansControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.post<PlansControllerCreateResponse>(
        `${root}/providers/${enc(providerId)}/plans`,
        body,
        options,
      ),
    update: (
      providerId: PlansControllerUpdatePathParams['providerId'],
      id: PlansControllerUpdatePathParams['planId'],
      body: PlansControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.patch<PlansControllerUpdateResponse>(
        `${root}/providers/${enc(providerId)}/plans/${enc(id)}`,
        body,
        options,
      ),
    delete: (
      providerId: PlansControllerDeletePathParams['providerId'],
      id: PlansControllerDeletePathParams['planId'],
      options: IntegrationMutationOptions = {},
    ) => http.delete<void>(`${root}/providers/${enc(providerId)}/plans/${enc(id)}`, options),
  },
  health: {
    list: (query: IntegrationHealthControllerListQuery = {}) =>
      http.get<IntegrationHealthControllerListResponse>(`${root}/health`, { query }),
    getByCapabilityId: (
      id: IntegrationHealthControllerFindByCapabilityIdPathParams['capabilityId'],
    ) =>
      http.get<IntegrationHealthControllerFindByCapabilityIdResponse>(`${root}/health/${enc(id)}`),
  },
  routes: {
    platform: {
      list: (query: PlatformIntegrationRoutesControllerListQuery = {}) =>
        http.get<PlatformIntegrationRoutesControllerListResponse>(`${root}/routes`, { query }),
      getById: (id: PlatformIntegrationRoutesControllerFindByIdPathParams['id']) =>
        http.get<PlatformIntegrationRoutesControllerFindByIdResponse>(resource('routes', id)),
      create: (
        body: PlatformIntegrationRoutesControllerCreateBody,
        options: IntegrationMutationOptions = {},
      ) =>
        http.post<PlatformIntegrationRoutesControllerCreateResponse>(
          `${root}/routes`,
          body,
          options,
        ),
      update: (
        id: PlatformIntegrationRoutesControllerUpdatePathParams['id'],
        body: PlatformIntegrationRoutesControllerUpdateBody,
        options: IntegrationMutationOptions = {},
      ) =>
        http.patch<PlatformIntegrationRoutesControllerUpdateResponse>(
          resource('routes', id),
          body,
          options,
        ),
      delete: (
        id: PlatformIntegrationRoutesControllerDeletePathParams['id'],
        options: IntegrationMutationOptions = {},
      ) => http.delete<void>(resource('routes', id), options),
    },
    organization: {
      list: (query: OrganizationIntegrationRoutesControllerListQuery = {}) =>
        http.get<OrganizationIntegrationRoutesControllerListResponse>(
          `${root}/organization/routes`,
          { query },
        ),
      getById: (id: OrganizationIntegrationRoutesControllerFindByIdPathParams['id']) =>
        http.get<OrganizationIntegrationRoutesControllerFindByIdResponse>(
          `${root}/organization/routes/${enc(id)}`,
        ),
      create: (
        body: OrganizationIntegrationRoutesControllerCreateBody,
        options: IntegrationMutationOptions = {},
      ) =>
        http.post<OrganizationIntegrationRoutesControllerCreateResponse>(
          `${root}/organization/routes`,
          body,
          options,
        ),
      update: (
        id: OrganizationIntegrationRoutesControllerUpdatePathParams['id'],
        body: OrganizationIntegrationRoutesControllerUpdateBody,
        options: IntegrationMutationOptions = {},
      ) =>
        http.patch<OrganizationIntegrationRoutesControllerUpdateResponse>(
          `${root}/organization/routes/${enc(id)}`,
          body,
          options,
        ),
      delete: (
        id: OrganizationIntegrationRoutesControllerDeletePathParams['id'],
        options: IntegrationMutationOptions = {},
      ) => http.delete<void>(`${root}/organization/routes/${enc(id)}`, options),
    },
  },
  exchanges: {
    list: (query: ExchangesControllerListQuery = {}) =>
      http.get<ExchangesControllerListResponse>(`${root}/exchanges`, { query }),
    getById: (id: ExchangesControllerFindByIdPathParams['exchangeId']) =>
      http.get<ExchangesControllerFindByIdResponse>(resource('exchanges', id)),
    listForConnection: (
      id: ExchangesControllerListForConnectionPathParams['connectionId'],
      query: ExchangesControllerListForConnectionQuery = {},
    ) =>
      http.get<ExchangesControllerListForConnectionResponse>(
        `${root}/connections/${enc(id)}/exchanges`,
        { query },
      ),
    getForConnection: (
      connectionId: ExchangesControllerFindForConnectionPathParams['connectionId'],
      id: ExchangesControllerFindForConnectionPathParams['exchangeId'],
    ) =>
      http.get<ExchangesControllerFindForConnectionResponse>(
        `${root}/connections/${enc(connectionId)}/exchanges/${enc(id)}`,
      ),
  },
  inboundEvents: {
    list: (query: InboundEventsControllerListQuery = {}) =>
      http.get<InboundEventsControllerListResponse>(`${root}/inbound-events`, { query }),
    getById: (id: InboundEventsControllerFindByIdPathParams['eventId']) =>
      http.get<InboundEventsControllerFindByIdResponse>(resource('inbound-events', id)),
    listForConnection: (
      id: InboundEventsControllerListForConnectionPathParams['connectionId'],
      query: InboundEventsControllerListForConnectionQuery = {},
    ) =>
      http.get<InboundEventsControllerListForConnectionResponse>(
        `${root}/connections/${enc(id)}/inbound-events`,
        { query },
      ),
    getForConnection: (
      connectionId: InboundEventsControllerFindForConnectionPathParams['connectionId'],
      id: InboundEventsControllerFindForConnectionPathParams['eventId'],
    ) =>
      http.get<InboundEventsControllerFindForConnectionResponse>(
        `${root}/connections/${enc(connectionId)}/inbound-events/${enc(id)}`,
      ),
  },
  subscriptions: {
    listPlatform: (query: PlatformIntegrationSubscriptionsControllerListQuery = {}) =>
      http.get<PlatformIntegrationSubscriptionsControllerListResponse>(`${root}/subscriptions`, {
        query,
      }),
    getPlatformById: (id: PlatformIntegrationSubscriptionsControllerFindByIdPathParams['id']) =>
      http.get<PlatformIntegrationSubscriptionsControllerFindByIdResponse>(
        `${root}/subscriptions/${enc(id)}`,
      ),
    listForOrganization: (query: SubscriptionsControllerListQuery = {}) =>
      http.get<SubscriptionsControllerListResponse>(`${root}/organization/subscriptions`, {
        query,
      }),
    getForOrganizationById: (id: SubscriptionsControllerFindByIdPathParams['id']) =>
      http.get<SubscriptionsControllerFindByIdResponse>(
        `${root}/organization/subscriptions/${enc(id)}`,
      ),
    createForOrganization: (
      body: SubscriptionsControllerCreateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.post<SubscriptionsControllerCreateResponse>(
        `${root}/organization/subscriptions`,
        body,
        options,
      ),
    updateForOrganization: (
      id: SubscriptionsControllerUpdatePathParams['id'],
      body: SubscriptionsControllerUpdateBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.patch<SubscriptionsControllerUpdateResponse>(
        `${root}/organization/subscriptions/${enc(id)}`,
        body,
        options,
      ),
    cancelForOrganization: (
      id: SubscriptionsControllerCancelPathParams['id'],
      options: IntegrationMutationOptions = {},
    ) =>
      http.delete<SubscriptionsControllerCancelResponse>(
        `${root}/organization/subscriptions/${enc(id)}`,
        options,
      ),
    startCheckoutForOrganization: (
      id: SubscriptionsControllerStartCheckoutPathParams['id'],
      body: SubscriptionsControllerStartCheckoutBody,
      options: IntegrationMutationOptions = {},
    ) =>
      http.post<SubscriptionsControllerStartCheckoutResponse>(
        `${root}/organization/subscriptions/${enc(id)}/checkout`,
        body,
        options,
      ),
  },
} as const;
export type IntegrationApi = typeof integrationApi;
