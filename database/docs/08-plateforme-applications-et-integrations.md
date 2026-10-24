# Plateforme d'applications et intégrations

## 1. Deux sens d'intégration

| Sens    | Question                                                                 | Tables                                                                                                                                                                            |
| ------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sortant | GUC consomme une API externe (administration fiscale, mobile money, SMS) | `integration_providers`, `integration_connections`, `integration_capabilities`, `integration_routes`, `integration_health`, `integration_exchanges`, `integration_inbound_events` |
| Entrant | Une application tierce consomme l'API de GUC et reçoit des événements    | `app_listings`, `app_versions`, `app_installations`, `app_access_tokens`, `webhook_*`, `metafield_*`, `app_extensions`, `app_plans`                                               |

## 2. Correspondance avec Shopify

| Shopify                              | GUC                                                                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App Store, revue avant publication   | `app_listings` (statuts `draft`, `in_review`, `published`, `suspended`, `retired`), permission `platform.review_apps`                                      |
| Installation par boutique            | `app_installations`, une installation vivante par organisation et application                                                                              |
| Access scopes                        | `api_scopes` (20 portées dont 8 sensibles), `app_versions.requested_scopes`, `app_installations.granted_scopes`                                            |
| Jetons offline, online, custom       | `app_access_tokens` (empreinte seule, portées incluses dans celles de l'installation)                                                                      |
| OAuth avec PKCE                      | `app_credentials`, `oauth_authorization_codes` (dix minutes au plus, S256 obligatoire)                                                                     |
| Custom apps                          | `app_listings.visibility = 'custom'` avec `owner_organization_id`                                                                                          |
| Webhooks                             | `webhook_topics` (11), `webhook_subscriptions` (HTTPS public seulement), `webhook_deliveries`, fonctions `publish_domain_event` et `record_webhook_result` |
| Metafields                           | `metafield_definitions`, `metafield_values` (type et existence de la ressource vérifiés)                                                                   |
| App extensions                       | `extension_points`, `app_extensions`                                                                                                                       |
| App billing                          | `app_plans`, `app_subscriptions`                                                                                                                           |
| Rate limits                          | `api_rate_limit_policies` (configuration, application dans l'API ou Redis)                                                                                 |
| Passerelles de paiement installables | `app_listings.kind = 'connector'` rattaché à `integration_providers`                                                                                       |

Les connexions d'intégration peuvent appartenir à une organisation (`integration_connections.organization_id`) : un jeton d'accès à une API fiscale est propre au contribuable, comme le compte marchand mobile money.

## 3. Principe « API réelle d'abord, repli ensuite »

1. `resolve_integration_route(organisation, capacité)` retourne les routes utilisables dans l'ordre : organisation, puis pays, puis global, puis repli (`manual` ou `queue`).
2. Une route réelle n'est retournée que si sa capacité est activée, hors mode `disabled`, hors bac à sable (sauf demande) et si son disjoncteur n'est pas ouvert.
3. `record_integration_result` fait évoluer le disjoncteur (seuil et délai configurables par capacité). Après le délai, la capacité est retentée.
4. Une capacité `live` exige une connexion de production activée avec accès confirmé et preuve. L'annuaire consigne ce qui a été constaté et ce qui reste à confirmer.

## 4. Ce que la recherche du 18 octobre 2026 a établi

| Système                                       | Niveau                     | Remarque                                                                                                                                            |
| --------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| DGI Cameroun (ATOM)                           | signalé, non confirmé      | Le guide officiel de la DSF décrit une soumission par jeton depuis un système comptable en ligne. Spécification et conditions d'accès non obtenues. |
| DGI Cameroun (OTP), TRESORPAY, annuaire NIU   | portail seul               | Aucune API publique trouvée.                                                                                                                        |
| MTN Mobile Money Collections (Cameroun)       | sur demande                | Page produit officielle, ouverture par contrat.                                                                                                     |
| Orange Money Web Payment                      | sur demande                | Réservé aux marchands enregistrés, Cameroun et République centrafricaine listés.                                                                    |
| Notch Pay                                     | documenté                  | Passerelle avec canaux MTN et Orange du Cameroun, compte marchand requis.                                                                           |
| Gabon (e-tax, DIGITAX), Congo (E-TAX)         | portail seul               | Aucune API publique trouvée.                                                                                                                        |
| Tchad (Darayib)                               | signalé, non confirmé      | Outil cité en 2020, état actuel inconnu.                                                                                                            |
| République centrafricaine, Guinée équatoriale | inconnu                    | Aucune plateforme confirmée.                                                                                                                        |
| Fournisseurs SMS                              | annoncé par le fournisseur | Documentation technique non vérifiée.                                                                                                               |

## 5. Hypothèses nouvelles

| ID   | Hypothèse                                                                                                                                                         | À valider         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| H-19 | Les webhooks transportent des identifiants et un statut, pas la ressource complète : l'application relit par l'API avec ses portées.                              | Produit           |
| H-20 | Un abonnement est désactivé après 8 échecs consécutifs ; une livraison est abandonnée après 12 essais, avec attente de 30 secondes doublée, plafonnée à 6 heures. | Produit           |
| H-21 | Les métachamps portent sur sept types de ressources ; l'orphelin après suppression d'une ressource n'est pas purgé automatiquement.                               | Technique         |
| H-22 | Les valeurs de limitation de débit (40 requêtes en rafale, 2 par seconde) sont des points de départ.                                                              | Technique         |
| H-23 | L'installation d'une application exige la permission `integrations.manage` ; aucune validation renforcée pour les portées sensibles n'est imposée en base.        | Produit, sécurité |
| H-24 | Le plan comptable est vide et doit être chargé, validé par deux personnes, puis affecté à l'organisation avant toute comptabilisation.                            | Expert-comptable  |
