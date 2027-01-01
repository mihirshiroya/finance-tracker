#!/usr/bin/env bash
# Exercise a disposable database on the local development PostgreSQL container.
set -euo pipefail
umask 077
container=${1:?Supply the local Postgres container name}
dir=$(mktemp -d)
export GNUPGHOME=$dir
source_db="drill_source_${BASHPID}"
target_db="drill_restore_${BASHPID}"
pg() { docker exec -i "$container" "$@"; }
cleanup() {
  if [[ -f "$dir/source" ]]; then pg dropdb -U finance "$source_db"; fi
  if [[ -f "$dir/target" ]]; then pg dropdb -U finance "$target_db"; fi
  gpgconf --kill gpg-agent
  rm -rf -- "$dir"
}
trap cleanup EXIT
pg createdb -U finance "$source_db"
touch "$dir/source"
pg createdb -U finance "$target_db"
touch "$dir/target"
pg pg_dump -U finance --schema-only --no-owner "${2:-finance}" | pg psql -Xq -v ON_ERROR_STOP=1 -U finance "$source_db"
pg psql -Xq -v ON_ERROR_STOP=1 -U finance "$source_db" <<'SQL'
with l as (insert into ledger(currency,time_zone) values ('USD','UTC') returning id)
insert into account(ledger_id,alias,type,currency,opening_minor,balance_minor)
select id,'Fixture','BANK','USD',1990,1990 from l;
SQL
openssl rand -hex 32 >"$dir/key"
crypt() { gpg --batch --pinentry-mode loopback --passphrase-file "$dir/key" "$@"; }
pg pg_dump -U finance -Fc "$source_db" | crypt --symmetric --cipher-algo AES256 >"$dir/archive.gpg"
crypt --decrypt "$dir/archive.gpg" | pg pg_restore -U finance --exit-on-error -d "$target_db"
result=$(pg psql -XAt -U finance "$target_db" -c "select count(*),sum(balance_minor),(select count(*) from balance_discrepancy) from account")
[[ "$result" == '1|1990|0' ]]
echo "Encrypted restore verified with a synthetic account"
