# Déploiement Vercel

Le frontend est déployé depuis `apps/web` par `.github/workflows/cd-frontend.yml` après un push sur `main` touchant le frontend ou ses dépendances, ou manuellement via `workflow_dispatch`.

## Configuration requise

1. Dans Vercel, lier le projet au dépôt et définir **Root Directory** sur `apps/web`.
2. Configurer les variables d’environnement de production requises par `apps/web/.env.example` dans les paramètres Vercel. Les valeurs `NEXT_PUBLIC_*` sont intégrées au build; `API_INTERNAL_URL` et les autres variables sans préfixe public restent côté serveur.
3. Ajouter ces secrets au dépôt GitHub :
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`

Le workflow installe le lockfile avec `pnpm install --frozen-lockfile`, récupère la configuration de production, exécute `vercel build --prod`, puis publie le build précompilé. Sans les trois secrets, le déploiement est explicitement ignoré avec un avertissement; la CI qualité reste indépendante.
