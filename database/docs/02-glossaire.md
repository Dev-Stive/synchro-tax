# Glossaire métier

Les termes ci-dessous sont ceux du cahier de conception et des maquettes. Le nom de table ou de colonne correspondant est donné pour que l'équipe parle le même langage que la base. Les définitions fiscales ne sont pas des définitions légales : elles décrivent l'usage dans le produit.

| Terme                          | Sens dans GUC                                                                                          | Où dans la base                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Contribuable                   | Personne physique ou entité qui a des obligations fiscales.                                            | `organizations`                                                      |
| Organisation (espace)          | Espace de travail d'un contribuable. Porte les opérations, factures, dossiers et membres.              | `organizations`                                                      |
| Activité individuelle          | Organisation de type `individual` : l'activité d'une personne physique.                                | `organizations.kind`                                                 |
| NIU                            | Numéro d'identifiant unique du contribuable. Format exact à confirmer.                                 | `organizations.niu`                                                  |
| Membre                         | Utilisateur rattaché à une organisation.                                                               | `organization_memberships`                                           |
| Habilitation                   | Rôle donné à un membre, éventuellement limité à une période.                                           | `access_grants`                                                      |
| Rôle de plateforme             | Rôle sans lien avec une organisation : administrateur GUC, validateur de règles, agent de support.     | `platform_role_assignments`                                          |
| Mandataire                     | Comptable ou tiers autorisé par une organisation à agir pour elle.                                     | rôle `accountant`                                                    |
| Opération comptable (écriture) | Recette ou dépense enregistrée.                                                                        | `accounting_entries`                                                 |
| Brouillon                      | État modifiable d'une écriture, facture, déclaration ou jeu de règles.                                 | colonnes `status`                                                    |
| Validée                        | Écriture figée. Toute modification passe par une correction.                                           | `entry_status`                                                       |
| Correction                     | Nouvelle écriture qui remplace une écriture validée, avec motif. L'originale passe à `corrected`.      | `accounting_entries.corrects_entry_id`                               |
| Période comptable              | Intervalle de dates, ouvert ou clôturé.                                                                | `accounting_periods`                                                 |
| Pièce justificative            | Fichier prouvant une opération, stocké hors base.                                                      | `documents`, `document_links`                                        |
| Tiers                          | Client ou fournisseur.                                                                                 | `business_parties`                                                   |
| Document commercial            | Devis, facture ou avoir.                                                                               | `invoices`                                                           |
| Avoir                          | Document qui annule ou réduit une facture. Règles à confirmer.                                         | `invoices.doc_type = 'credit_note'`                                  |
| Règlement client               | Somme reçue d'un client pour une facture.                                                              | `invoice_payments`                                                   |
| Obligation                     | Chose à faire à une date pour une période : déclaration, état, renouvellement.                         | `organization_obligations`                                           |
| Référentiel fiscal             | Ensemble versionné de règles : source, validité, formule.                                              | `tax_rule_sets`, `tax_rules`                                         |
| Jeu de démonstration           | Référentiel illustratif jamais présenté comme officiel.                                                | `tax_rule_sets.is_demonstration`                                     |
| Calcul (estimation)            | Résultat figé d'une règle sur des entrées précises, avec son explication.                              | `tax_calculations`                                                   |
| Calcul officiel                | Calcul fait avec un jeu validé, non démonstratif et valide à la période. Déterminé par la base.        | `tax_calculations.is_official`                                       |
| Dossier de déclaration         | Préparation, vérification, envoi et suivi d'une déclaration pour une obligation.                       | `declaration_cases`                                                  |
| Statut interne                 | État connu de GUC.                                                                                     | `declaration_cases.status`                                           |
| Statut confirmé                | État attesté par l'organisme ou le prestataire, avec preuve.                                           | `external_reference`, `external_confirmed_at`, `confirmation_source` |
| Revue (approbation)            | Validation par une personne différente du préparateur.                                                 | `review_required`, `reviewed_by`                                     |
| Tentative de paiement          | Demande de paiement auprès d'un prestataire, avec référence et clé d'idempotence.                      | `payment_attempts`                                                   |
| Événement de paiement          | Message du prestataire (callback ou interrogation).                                                    | `payment_events`                                                     |
| Reçu                           | Preuve d'un paiement confirmé.                                                                         | `payment_receipts`                                                   |
| Bac à sable                    | Environnement de test dont les résultats n'ont aucune valeur officielle.                               | `is_sandbox`                                                         |
| Idempotence                    | Propriété d'une opération répétée qui ne produit son effet qu'une fois.                                | clés `idempotency_key`, `provider_event_id`                          |
| Journal d'audit                | Trace chaînée des actions sensibles.                                                                   | `audit_events`                                                       |
| Outbox                         | File des événements à publier, écrite dans la même transaction que le changement.                      | `outbox_events`                                                      |
| RLS                            | Sécurité au niveau des lignes de PostgreSQL : une session ne voit que les lignes de ses organisations. | migration 0011                                                       |
