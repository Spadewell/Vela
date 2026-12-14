#!/usr/bin/env bash
# Runs the migrations, seed and booking tests against a plain local Postgres (no Docker needed).
# Usage: PGHOST=/tmp/pg PGPORT=54329 PGUSER=postgres supabase/tests/run_local.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=vela_test
dropdb --if-exists "$DB" && createdb "$DB"
run() { psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$1"; }
run tests/supabase_stub.sql
for f in migrations/*.sql; do run "$f"; done
run seed.sql
psql -d "$DB" -f tests/booking_test.sql
