# Contribuer

## Ajouter une migration

1. Numéroter la migration dans la foulée de la dernière (ex. `0023_<domaine>.sql`).
2. Respecter la structure : un fichier = une transaction logique, `SET LOCAL search_path`.
3. Documenter chaque table, vue, fonction et type via `COMMENT ON` **dans la migration elle-même** — `generate_comments.py` complètera les cas résiduels.
4. Ajouter la migration dans `migrations/` **et** générer son `down/` avec `python3 scripts/generate_down.py`.
5. Compléter `scripts/descriptions.py` si de nouvelles colonnes communes apparaissent (sinon `--check` échouera).
6. Ajouter une suite de tests `tests/NN_<domaine>.sql` utilisant `_helpers.sql` (`expect_ok`, `expect_error`, `expect_true`).
7. Lancer :
   ```bash
   ./guc.sh refresh
   ```
