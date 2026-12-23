# Déploiement Railway

L’API NestJS se déploie depuis le workflow `.github/workflows/cd-backend.yml` après un push sur `main` touchant l’API ou ses dépendances, ou manuellement via `workflow_dispatch`. Le workflow construit et valide l’image Docker avant de l’envoyer à Railway. La configuration active est [`railway.toml`](../../railway.toml), à la racine du dépôt; le service Railway doit utiliser la racine du dépôt comme répertoire source.

## Configuration requise

Créer un service Railway pour l’API, sélectionner le dépôt et configurer les variables runtime selon [`apps/api/.env.example`](../../apps/api/.env.example). Au minimum, prévoir les connexions PostgreSQL et Redis, `SESSION_SECRET`, les paramètres Supabase et les URL publiques/CORS correspondant au frontend. Garder les secrets exclusivement dans Railway.

Ajouter les secrets suivants dans les paramètres du dépôt GitHub :

- `RAILWAY_TOKEN`
- `RAILWAY_PROJECT_ID`
- `RAILWAY_SERVICE_ID`
- `RAILWAY_ENVIRONMENT_ID`

Sans ces secrets, le workflow signale explicitement que le déploiement est ignoré; les contrôles CI ne dépendent pas de Railway.
