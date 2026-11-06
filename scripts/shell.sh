#!/usr/bin/env bash
set -euo pipefail
cd ~/GUC/apps/web/features/auth/hooks

# ── 1. Créer les sous-dossiers ────────────────────────────────────────
mkdir -p auth oauth me platform

# ── 2. Déplacer les 3 hooks déjà générés (auth flow) ─────────────────
mv use-login.ts          auth/
mv use-register.ts       auth/
mv use-mfa-challenge.ts  auth/

# ── 3. Déplacer les hooks encore à générer (vides pour l'instant) ────
#     auth flow
mv use-logout.ts         auth/  2>/dev/null || true
mv use-refresh.ts        auth/  2>/dev/null || true
mv use-verify-contact.ts auth/  2>/dev/null || true
mv use-password-reset.ts auth/  2>/dev/null || true

#     oauth
mv use-oauth.ts          oauth/ 2>/dev/null || true
mv use-oauth-link.ts     oauth/ 2>/dev/null || true
mv use-oauth-unlink.ts   oauth/ 2>/dev/null || true
mv use-apple-sign-in.ts  oauth/ 2>/dev/null || true

#     me (self-service)
mv use-profile.ts        me/    2>/dev/null || true
mv use-devices.ts        me/    2>/dev/null || true
mv use-mfa-factors.ts    me/    2>/dev/null || true
mv use-sessions.ts       me/    2>/dev/null || true
mv use-consents.ts       me/    2>/dev/null || true

#     platform (admin)
mv use-users.ts          platform/ 2>/dev/null || true

# ── 4. Vérifier que rien n'a été oublié à la racine ──────────────────
echo "── Reste à la racine (doit être vide) ──"
find . -maxdepth 1 -name 'use-*.ts' -type f

# ── 5. Structure finale ──────────────────────────────────────────────
echo ""
echo "── Structure finale ──"
find . -type f -name 'use-*.ts' | sort