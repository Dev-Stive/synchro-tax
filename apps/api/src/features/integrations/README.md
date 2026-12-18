# Intégrations : périmètre et contrat API

> **Activation progressive.** Les catalogues `integration_capability_types` et
> `integration_providers`, ainsi que les connexions, capacités et plans de plateforme, sont actifs sous
> `/v1/integrations` avec le rôle plateforme et la permission
> `platform.manage_integrations`. Les routes et commandes de souscription
> organisationnelles utilisent la permission `integrations.manage` et
> l’organisation du contexte de session. Le checkout NotchPay demeure inactif
> tant que l’accès marchand et le contrat fournisseur ne sont pas confirmés.
> La santé, les échanges et les événements entrants sont actifs en lecture seule.
> Les pages web ne sont pas connectées à ces contrats.

Ce document est la référence pour l’activation progressive des API d’intégration. Les sources
canoniques sont `database/migrations/0008_payments_links.sql`,
`database/migrations/0015_integration_routing.sql`,
`database/migrations/0021_rls_supabase_hardening.sql`,
`database/migrations/0023_integration_addons.sql` et
`database/migrations/0025_integration_secrets_vault.sql`,
`database/migrations/0060_integration_platform_policies.sql`,
`database/migrations/0065_integration_subscription_reads.sql`,
`database/migrations/0066_integration_subscription_billing.sql` et
`database/migrations/0067_payment_gateway_routing.sql`. Les types de capacité sont seedés dans
`database/seeds/reference/001_reference_data.sql`.

## 1. Portée des données

| Table                                     | Portée déterminée par le schéma                | Relation / règles importantes                                                                                                                                                                                        |
| ----------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `integration_providers`                   | Plateforme                                     | Catalogue global. Les fournisseurs peuvent référencer des plans et des connexions.                                                                                                                                   |
| `integration_capability_types`            | Référentiel global                             | `code` est la clé primaire des capacités connues du système; écritures réservées aux migrations et seeds.                                                                                                            |
| `integration_connections`                 | Plateforme                                     | La migration 0023 supprime `organization_id`; `provider_id` rattache la connexion à un fournisseur. `secret_reference` est uniquement une référence Vault.                                                           |
| `integration_plans`                       | Plateforme                                     | `provider_id` obligatoire; code unique par fournisseur.                                                                                                                                                              |
| `integration_capabilities`                | Plateforme                                     | `connection_id` obligatoire; `capability_code` référence le type global; unicité par connexion et type.                                                                                                              |
| `integration_health`                      | Plateforme, calculée                           | Clé primaire `capability_id`; état du disjoncteur, exposé en lecture seule sans synthèse d’un état absent.                                                                                                           |
| `integration_exchanges`                   | Journal plateforme append-only                 | `connection_id` nullable pour les étapes sans connexion (notamment fallback); le trigger refuse mise à jour et suppression.                                                                                          |
| `integration_inbound_events`              | Journal plateforme avec résultat de traitement | `connection_id` obligatoire; l’événement ne se supprime pas et seul son résultat peut évoluer.                                                                                                                       |
| `integration_routes`                      | Mixte, colonne `route_scope`                   | `platform`, `country` ou `organization`; l’API limite les écritures à la portée correspondant au contrôleur et au contexte authentifié.                                                                              |
| `integration_subscriptions`               | Organisation, consommée par le moteur          | `organization_id` obligatoire; prix et périodicité figés. Le tenant peut souscrire, changer un plan pending, démarrer un checkout et annuler. L’activation payante exige webhook signé et statut distant concordant. |
| `integration_subscription_charges`        | Organisation, paiement GUC → client            | Montant, devise et périodicité immuables; une charge ouverte maximum par souscription. Table distincte des paiements de factures client.                                                                             |
| `integration_subscription_payment_events` | Journal système des événements                 | Déduplication par événement fournisseur; métadonnées minimisées et preuve HMAC vérifiée.                                                                                                                             |

Il n’existe pas de portée organisationnelle pour les connexions, capacités, plans, états de santé,
échanges ou événements entrants. Une page organisation ne doit donc pas les traiter comme des
ressources appartenant au tenant. `integration_exchanges` et `integration_inbound_events` ne
contiennent pas d’`organization_id`; leur accès doit rester administré plateforme tant qu’un
modèle de propriété tenant n’existe pas en base.

### Politiques RLS et portée d’accès

La migration 0060 rétablit une politique de lecture globale sur les connexions afin que le moteur de
routage continue de fonctionner; leurs écritures sont réservées à la permission plateforme. Les
plans actifs restent lisibles par le catalogue; une organisation peut aussi lire le plan référencé
par ses propres souscriptions, même s’il est inactif. La plateforme peut lire et administrer le
catalogue complet, et consulter les souscriptions. Les routes gardent leur politique `write_own` pour
les lignes organisationnelles; une politique distincte protège les portées `platform` et `country`.
Les tables de journaux et d’état système gardent leurs permissions runtime existantes et ne doivent
être exposées qu’au moyen d’endpoints plateforme en lecture seule.

## 2. Navigation web prévue

| Ressource                           | Route                                                                       |
| ----------------------------------- | --------------------------------------------------------------------------- |
| Fournisseurs                        | `/admin/integrations/providers`                                             |
| Types de capacité                   | `/admin/integrations/capability-types`                                      |
| Connexions globales                 | `/admin/integrations/connections`                                           |
| Capacités globales                  | `/admin/integrations/capabilities`                                          |
| Routes plateforme/pays              | `/admin/integrations/routes`                                                |
| Plans                               | `/admin/integrations/plans`                                                 |
| Santé, échanges, événements         | `/admin/integrations/health`, `/exchanges`, `/inbound-events`               |
| Connexions d’un fournisseur         | `/admin/integrations/providers/{providerId}/connections`                    |
| Détail et enfants d’une connexion   | `/admin/integrations/providers/{providerId}/connections/{connectionId}/...` |
| Capacités d’une connexion           | `.../connections/{connectionId}/capabilities`                               |
| Index et détail de santé            | `/admin/integrations/health`                                                |
| Échanges d’une connexion            | `.../connections/{connectionId}/exchanges`                                  |
| Événements entrants d’une connexion | `.../connections/{connectionId}/inbound-events`                             |
| Plans d’un fournisseur              | `/admin/integrations/providers/{providerId}/plans`                          |
| Routes organisationnelles           | `/integrations/organization/routes` (organisation dérivée du contexte)      |

Les routes de détail et les ressources enfants gardent les identifiants de tous leurs parents.
Ne pas ajouter les ressources de plateforme au menu organisationnel. Les index transverses du menu
administrateur servent à la découverte; les fiches parentes fournissent les liens contextualisés.

## 3. Contrat API

Les types de capacité, les fournisseurs, les connexions, les capacités, les plans, les routes
plateforme/pays et la lecture plateforme des souscriptions sont les ressources plateforme actives.
Le chemin n’ajoute pas de segment `platform`; le rôle plateforme et la permission seedée sont
vérifiés côté serveur. Les routes et la lecture des souscriptions organisationnelles sont actives
sous des contrôleurs séparés; aucun identifiant de tenant n’est fourni par le client.

### Plateforme

Préfixe : `/v1/integrations`.

| Méthodes / route                                                                                    | Table(s)                         | Permission                                             |
| --------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------ |
| `GET /providers`, `GET /providers/{providerId}`                                                     | `integration_providers`          | Actif : `platform.manage_integrations`                 |
| `POST /providers`, `PATCH /providers/{providerId}`, `DELETE /providers/{providerId}`                | `integration_providers`          | Actif : `platform.manage_integrations`                 |
| `GET /capability-types`, `GET /capability-types/{code}`                                             | `integration_capability_types`   | Actif : `platform.manage_integrations`                 |
| `GET /connections`, `GET /connections/{connectionId}`                                               | `integration_connections`        | Actif : `platform.manage_integrations`                 |
| `GET /providers/{providerId}/connections`, `GET .../{connectionId}`                                 | `integration_connections`        | Actif : `platform.manage_integrations`                 |
| `POST /providers/{providerId}/connections`, `PATCH .../{connectionId}`, `DELETE .../{connectionId}` | `integration_connections`        | Actif : `platform.manage_integrations`                 |
| `DELETE /providers/{providerId}/connections/{connectionId}/secret`                                  | `integration_connections`, Vault | Actif : `platform.manage_integrations`                 |
| `GET /plans` (filtrable par fournisseur)                                                            | `integration_plans`              | Actif : `platform.manage_integrations`                 |
| `GET /providers/{providerId}/plans`, `GET .../{planId}`                                             | `integration_plans`              | Actif : `platform.manage_integrations`                 |
| `POST /providers/{providerId}/plans`, `PATCH .../{planId}`, `DELETE .../{planId}`                   | `integration_plans`              | Actif : `platform.manage_integrations`                 |
| `GET /capabilities` (filtrable par connexion et fournisseur)                                        | `integration_capabilities`       | Actif : `platform.manage_integrations`                 |
| `GET /capabilities/{capabilityId}`                                                                  | `integration_capabilities`       | Actif : `platform.manage_integrations`                 |
| `GET /providers/{providerId}/connections/{connectionId}/capabilities` et `GET .../{capabilityId}`   | `integration_capabilities`       | Actif : `platform.manage_integrations`                 |
| `POST .../capabilities`, `PATCH .../{capabilityId}`, `DELETE .../{capabilityId}`                    | `integration_capabilities`       | Actif : `platform.manage_integrations`                 |
| `GET /health`, `GET /health/{capabilityId}`                                                         | `integration_health`             | Actif : `platform.manage_integrations`                 |
| `GET /routes`, `GET /routes/{routeId}`                                                              | `integration_routes`             | Actif : `platform.manage_integrations`                 |
| `POST /routes`, `PATCH /routes/{routeId}`, `DELETE /routes/{routeId}`                               | `integration_routes`             | Actif : `platform.manage_integrations`                 |
| `GET /exchanges`, `GET /exchanges/{exchangeId}` (filtrable par connexion)                           | `integration_exchanges`          | Actif : `platform.manage_integrations` (lecture seule) |
| `GET /inbound-events`, `GET /inbound-events/{eventId}` (filtrable par connexion)                    | `integration_inbound_events`     | Actif : `platform.manage_integrations` (lecture seule) |
| `GET /connections/{connectionId}/exchanges`, `GET .../{exchangeId}`                                 | `integration_exchanges`          | Actif : `platform.manage_integrations` (lecture seule) |
| `GET /connections/{connectionId}/inbound-events`, `GET .../{eventId}`                               | `integration_inbound_events`     | Actif : `platform.manage_integrations` (lecture seule) |
| `GET /subscriptions`, `GET /subscriptions/{id}`                                                     | `integration_subscriptions`      | Actif : `platform.manage_integrations` (lecture seule) |

Échanges et événements sont des lectures de journal. Aucun endpoint CRUD générique ne doit les
modifier ni les supprimer. Une action de retraitement d’événement, si elle est décidée, doit être
une commande explicite, auditée et limitée au résultat de traitement autorisé par le trigger.

### Organisation

Préfixe : `/v1/integrations/organization`. L’organisation active est lue depuis
`RequestContext.organizationId`, défini par les guards d’authentification; aucun
identifiant d’organisation ne figure dans l’URL, la query ou le corps.

| Méthodes / route                                                      | Table(s)                                           | Permission            |
| --------------------------------------------------------------------- | -------------------------------------------------- | --------------------- |
| `GET /routes`, `GET /routes/{routeId}`                                | `integration_routes`                               | `integrations.manage` |
| `POST /routes`, `PATCH /routes/{routeId}`, `DELETE /routes/{routeId}` | `integration_routes`                               | `integrations.manage` |
| `GET /subscriptions`, `GET /subscriptions/{id}`                       | `integration_subscriptions`                        | `integrations.manage` |
| `POST /subscriptions`                                                 | `integration_subscriptions`                        | `integrations.manage` |
| `PATCH /subscriptions/{id}`                                           | `integration_subscriptions`                        | `integrations.manage` |
| `DELETE /subscriptions/{id}`                                          | `integration_subscriptions`, charges ouvertes      | `integrations.manage` |
| `POST /subscriptions/{id}/checkout`                                   | `integration_subscription_charges`, PaymentGateway | `integrations.manage` |

Webhook public : `POST /v1/webhooks/payments/{providerCode}`. Le module
`payment-gateway` vérifie la signature sur `rawBody`, interroge le fournisseur
associé à la charge par la connexion d’origine et ne conserve pas le payload
brut. NotchPay est le seul adaptateur dont le protocole de webhook est
actuellement implémenté; les autres fournisseurs restent inactifs tant que
leurs protocoles ne sont pas vérifiés. Les événements reçus en double sont
dédupliqués. Un paiement confirmé après annulation est signalé
`refund_required` et n’active jamais la souscription.

Chaque query et mutation organisationnelle prend l’organisation depuis le contexte authentifié;
le client ne fournit jamais d’identifiant d’organisation. Vérifier l’appartenance effective et
renvoyer `404` pour une ressource d’un autre tenant. L’API ne doit permettre que les mutations des
lignes `route_scope = 'organization'`; les portées `platform` et `country` sont administrées
plateforme.

### Permissions retenues

Le seed contient `platform.manage_integrations` et `integrations.manage`. Le catalogue global des
types et les ressources plateforme utilisent `platform.manage_integrations`; les routes
organisationnelles utilisent `integrations.manage`. Ne pas créer de permission ad hoc.

## 4. DTO, sécurité et comportements attendus

- Utiliser `limit` et `cursor` pour toute liste; valeur par défaut 50, maximum 200. Retourner les
  métadonnées de pagination et ne jamais matérialiser toute une table de journal.
- Exiger `Idempotency-Key` pour toute mutation `POST`, `PATCH`, `PUT` ou `DELETE`, conformément à l’intercepteur global.
- Valider en DTO les contraintes de la base : URL HTTPS, enums, bornes numériques, codes, relations,
  dates et cohérence `route_scope`. La base reste l’autorité finale.
- Traduire les violations attendues (`23505`, `23503`, `23514`, `42501`) en réponses problem+json
  RFC 9457, sans exposer de message SQL ni de secret.
- Ne jamais retourner le secret, le contenu déchiffré du Vault, ou une valeur permettant de le
  reconstruire. Les réponses connexion exposent seulement `hasSecret`; la référence Vault reste
  interne au dépôt et au service.
- Les prix de catalogue et de charge sont calculés côté serveur et persistés comme snapshots.
  La portée tenant dérive exclusivement de `RequestContext.organizationId`; aucune commande
  n’accepte de montant, fournisseur ou identifiant d’organisation fourni par le client.
- Les offres gratuites sont activées immédiatement. Les plans avec `trial_days > 0` sont refusés
  tant qu’un échéancier d’essai/facturation n’est pas opérationnel. Les offres payantes restent
  pending jusqu’à preuve de paiement; les périodes mensuelles/annuelles sont facturées pour une
  période, sans renouvellement automatique dans cette première version.
- Les charges de souscription ne sont pas des factures légales émises par GUC. Aucune facture
  comptable ou fiscale n’est créée tant que l’émetteur légal et les paramètres fiscaux de GUC ne
  sont pas définis.
- La migration 0066 crée NotchPay désactivé, sans secret et sans accès confirmé. Ne pas l’activer
  avant validation du contrat NotchPay actuel, des clés de production et de l’autorisation marchand.
- Une connexion doit être désactivée avant la révocation de son secret. La suppression de la ligne
  exige également l'absence de secret et de ressources dépendantes; les clés étrangères restent
  l'autorité finale pour les capacités, routes et prestataires de paiement.
- Auditer les changements plateforme, changements de configuration, créations/annulations
  d’abonnement et commandes de retraitement.
- Pour les journaux, limiter les champs de payload exposés, appliquer la politique de rétention et
  masquer les données personnelles ou secrets.
- Ne pas considérer les contrôles de sidebar ou de page comme des frontières de sécurité.

## 5. Séquence d’activation et tests requis

1. Vérifier l’application de la migration 0060 et tester les rôles/portées RLS après la migration 0023.
2. Les ressources plateformes Types de capacité, Fournisseurs, Connexions, Capacités et Plans
   disposent maintenant de leurs DTO, contrôleurs, services, dépôts et tests ciblés.
3. La ressource Santé et les journaux des échanges et événements entrants sont actifs en lecture
   seule. Les routes plateforme/pays et organisationnelles sont enregistrées avec des permissions
   et des filtres SQL distincts.
4. Les contrôleurs actifs sont enregistrés dans `IntegrationsModule`. Les commandes de
   souscription sont tenant-scoped et idempotentes; le paiement NotchPay demeure inactif par
   défaut. Le checkout ne génère ni facture légale ni renouvellement automatique.
5. Maintenir les tests ciblés de permissions, d’isolation tenant, de clés étrangères, de portée,
   de pagination, d’idempotence, d’append-only et d’absence de fuite de secrets. Les journaux
   append-only n’acceptent aucune mutation via l’API et leurs payloads ne sont pas exposés.
6. Générer les contrats OpenAPI, vérifier leur diff et lancer les tests unitaires et d’intégration.

L’endpoint administrateur du catalogue de types est exposé en lecture seule parce que la migration
`0021_rls_supabase_hardening.sql` retire INSERT, UPDATE et DELETE au rôle `guc_app`.
Ses ajouts ou changements passent par une migration et un seed révisés. Les autres pages web
continuent d'afficher un état « API non activée » jusqu'à l'implémentation complète de leur ressource.
