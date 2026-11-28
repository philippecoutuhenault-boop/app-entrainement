#!/usr/bin/env bash
# Concatène migrations + données initiales en un seul fichier à coller
# dans l'éditeur SQL de Supabase : supabase/supabase-complet.sql
set -euo pipefail
cd "$(dirname "$0")/.."

OUT=supabase/supabase-complet.sql
{
  echo "-- Fichier généré par scripts/bundle-sql.sh — ne pas modifier à la main."
  echo "-- À coller dans l'éditeur SQL de Supabase, APRÈS avoir créé ton utilisateur"
  echo "-- dans Authentication > Users. Tout s'exécute dans une seule transaction."
  echo "begin;"
  for f in supabase/migrations/*.sql supabase/seed.sql; do
    echo
    echo "-- ===== $f ====="
    cat "$f"
  done
  echo
  echo "commit;"
} > "$OUT"
echo "$OUT"
