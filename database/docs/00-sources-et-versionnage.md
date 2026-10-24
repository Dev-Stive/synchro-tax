### `database/docs/00-sources-et-versionnage.md`

# Sources et versionnage

## Hiérarchie des sources

En cas de contradiction entre documents, l'ordre de priorité est :

1. **Cahier de conception fonctionnelle v1.0** (PDF, 11 octobre 2026) — fait foi.
2. **Infographie « Documentation technique » v1.0** (10 mai 2025) — vision produit, ne remplace pas le cahier.
3. **Registre de décisions** (`docs/01-hypotheses-et-decisions.md`) — arbitrages progressifs.

## Contradictions identifiées et tranchées

| #   | Source A                                  | Source B                                   | Décision                                     |
| --- | ----------------------------------------- | ------------------------------------------ | -------------------------------------------- |
| 1   | Cahier 11/10/2026                         | Infographie 10/05/2025                     | Cahier prime                                 |
| 2   | Télédéclaration acquise (infographie)     | Conditionnée à intégration réelle (cahier) | Cahier prime                                 |
| 3   | Régime automatique, montants IGS/IRPP/TVA | Aucun taux non validé                      | Montants illustratifs, jamais dans les seeds |
| 4   | OHADA/RGPD cités (infographie)            | Absents (cahier)                           | À CONFIRMER par expert                       |
| 5   | Hébergement Cameroun (infographie)        | Décision ouverte D-013                     | Non figé                                     |
| 6   | Mot de passe + OTP (infographie)          | Authentification renforcée (cahier)        | Décision D-017                               |
| 7   | Parcours 5 étapes                         | Parcours 9 étapes                          | 9 étapes référence                           |
| 8   | Modèle infographie                        | Modèle cahier                              | Décision D-004                               |
| 9   | Devis + avoirs (infographie)              | Factures seules (cahier)                   | Hors MVP tant que non arbitré                |

## Règles

- **Aucun chiffre fiscal inventé** ne doit entrer dans un seed, une migration ou un test.
- Toute donnée non validée est marquée `is_demonstration = true` ou `is_sandbox = true`.
- La migration 0022 documente chaque objet ; toute nouvelle migration doit respecter cette règle.
