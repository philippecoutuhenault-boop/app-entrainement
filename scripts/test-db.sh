#!/usr/bin/env bash
# Teste migrations + données initiales sur une base PostgreSQL locale jetable.
# Prérequis : PostgreSQL démarré (sudo service postgresql start).
# Variables : PGUSER (défaut postgres), DB_TEST (défaut app_entrainement_test).
set -euo pipefail
cd "$(dirname "$0")/.."

DB="${DB_TEST:-app_entrainement_test}"

# En root (machine de dev Claude), on passe par l'utilisateur système postgres.
run_sql() { # $1 = base; SQL lu sur l'entrée standard
  if [ "$(id -u)" = 0 ] && [ -z "${PGHOST:-}" ]; then
    su postgres -c "psql -X -q -v ON_ERROR_STOP=1 -d '$1'"
  else
    psql -X -q -v ON_ERROR_STOP=1 -U "${PGUSER:-postgres}" -d "$1"
  fi
}
run_file() { run_sql "$1" < "$2"; } # $1 = base, $2 = fichier
run_cmd() { echo "$2" | run_sql "$1"; } # $1 = base, $2 = commande

prepare() { # $1 = base
  run_cmd postgres "drop database if exists $1;"
  run_cmd postgres "create database $1;"
  run_file "$1" tests/db/supabase-stub.sql
  run_cmd "$1" "insert into auth.users (email) values ('athlete@example.test');"
}

echo "1/2 Migrations séparées + données initiales (rejouées 2 fois)"
prepare "$DB"
for f in supabase/migrations/*.sql; do run_file "$DB" "$f"; done
run_file "$DB" supabase/seed.sql
run_file "$DB" supabase/seed.sql
run_file "$DB" tests/db/verifications.sql

echo "2/2 Fichier unique pour l'éditeur SQL de Supabase"
bash scripts/bundle-sql.sh > /dev/null
prepare "$DB"
run_file "$DB" supabase/supabase-complet.sql
run_file "$DB" tests/db/verifications.sql

run_cmd postgres "drop database if exists $DB;"
echo "Base de données : tous les tests passent."
