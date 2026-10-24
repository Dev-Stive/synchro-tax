# Politique de Sécurité — GUC

## Versions supportées

| Version | Supportée |
| ------- | --------- |
| 0.1.x   | ✅        |

## Signaler une vulnérabilité

**N'ouvrez PAS une issue publique pour les vulnérabilités de sécurité.**

Envoyez un courriel à **security@guc.cm** avec :

- Une description de la vulnérabilité
- Les étapes de reproduction
- L'impact potentiel
- Si possible, une suggestion de correctif

Vous recevrez une réponse sous 72 heures. Si la vulnérabilité est confirmée,
nous publierons un correctif dans les plus brefs délais et vous créditerons
dans le CHANGELOG (sauf si vous préférez rester anonyme).

## Périmètre

Sont concernés :

- L'API NestJS (`apps/api`)
- Le frontend Next.js (`apps/web`)
- Les services FastAPI (`apps/services/*`)
- Les schémas de base de données (`database/`)
- Les workflows CI/CD (`.github/workflows/`)

## Bonnes pratiques de sécurité du projet

- **Isolation RLS** : toutes les requêtes passent par `TenantContextRunner`.
- **Aucun secret dans le code** : secrets via variables d'environnement.
- **Validation Zod** : toutes les entrées sont validées côté serveur.
- **Idempotence** : `Idempotency-Key` obligatoire sur les POST.
- **Audit** : `audit_events` chaînés par hash.
- **Chiffrement** : HTTPS obligatoire, HSTS, cookies `httpOnly` + `Secure`.

## Références

- [Threat Model](docs/security/threat-model.md)
