> Rôle : Doc racine — structure, prérequis, démarrage.
>
> Dépend de :
>
> - .env.example

# Readme

> À compléter.

# Depuis la racine du monorepo

cat > README.md <<'EOF'

# GUC — Guichet Unique des Contribuables

Plateforme de conformité comptable et fiscale pour le Cameroun et la CEMAC.

## Structure

- `apps/api` — API NestJS (auth, RLS, guards, interceptors, i18n)
- `apps/web` — Next.js 16 (App Router, next-intl, providers)
- `apps/services` — 4 micro-services FastAPI (tax-engine, OCR, reconciliation, PDF)
- `packages/ui` — composants shadcn (base-mira) + tokens
- `packages/contracts` — types générés depuis OpenAPI
- `database` — 22 migrations PostgreSQL, seeds, tests SQL
- `public/` (dans apps/api) — console de monitoring statique

## Démarrage rapide

```bash
pnpm install
pnpm setup      # cp .env, uv sync, migrations, seeds
pnpm dev:all    # API + web + 4 services FastAPI
```
