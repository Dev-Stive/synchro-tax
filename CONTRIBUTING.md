# Guide de Contribution — GUC

Merci de votre intérêt pour GUC ! Ce document décrit les conventions et le
processus de contribution.

## Prérequis

- Node.js ≥ 22 (`nvm use`)
- pnpm ≥ 9 (`corepack enable`)
- Python ≥ 3.12 + `uv`
- PostgreSQL 16 + `psql`
- Supabase CLI

## Installation

```bash
pnpm setup   # bootstrap complet
pnpm dev:all # lance web + api + services FastAPI
```

## Workflow Git

Nous utilisons **Git Flow** simplifié :

- `main` : production, protégée
- `develop` : intégration
- `feat/<scope>-<description>` : nouvelle fonctionnalité
- `fix/<scope>-<description>` : correctif
- `chore/<scope>-<description>` : maintenance

## Conventional Commits

Format obligatoire :

```
<type>(<scope>): <subject>
```

Types : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

Exemples :

```
feat(api): ajouter l'endpoint de création de facture
fix(web): corriger le calcul de la TVA sur les avoirs
docs(database): documenter les contraintes RLS
```

## Pull Requests

1. Créez une branche depuis `develop`.
2. Commitez avec Conventional Commits.
3. Lancez `pnpm check` (typecheck + lint + test) avant de pousser.
4. Ouvrez une PR vers `develop` avec le template.
5. Un relecteur approuve, la CI passe, la PR est fusionnée.

## Tests

```bash
pnpm test        # tests unitaires
pnpm test:e2e    # tests E2E Playwright
pnpm db:test     # tests SQL
```

## Code Style

- **TypeScript** : ESLint + Prettier (voir `eslint.config.mjs`)
- **Python** : Ruff
- **Commits** : commitlint (voir `commitlint.config.js`)

## Sécurité

- Ne jamais commiter de secrets (`.env`, clés, tokens).
- Toute entrée utilisateur doit être validée par Zod.
- Toute requête DB doit passer par `TenantContextRunner`.

## Licence

En contribuant, vous acceptez que vos contributions soient sous licence
propriétaire GUC.
