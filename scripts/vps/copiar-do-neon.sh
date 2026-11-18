#!/bin/sh
# Copia o banco do Neon para o Postgres da VPS — a virada (docs/DEPLOY-VPS.md, Fase C).
#
#   ./scripts/vps/copiar-do-neon.sh 'postgresql://neondb_owner:...@...neon.tech/neondb?sslmode=require'
#
# Use a URL de DONO (neondb_owner): o papel da aplicação não enxerga tudo, por
# causa do RLS. Os dois bancos são Postgres 16 — a mesma versão maior, então o
# dump volta sem conversão.
#
# DESTRUTIVO na VPS: substitui o que estiver lá. Feito para o banco recém-criado.
# Depois roda o migrar, que refaz papel da aplicação, permissões, RLS e gatilhos.
set -eu
cd "$(dirname "$0")/../.."
origem="${1:?informe a URL do Neon (dono)}"
compose="docker compose -f compose.vps.yml --env-file .env.vps"

printf 'Isto SUBSTITUI o banco da VPS pelo do Neon. Digite COPIAR para seguir: '
read -r confirmacao
[ "$confirmacao" = "COPIAR" ] || { echo "cancelado"; exit 1; }

$compose up -d postgres --wait
$compose stop app 2>/dev/null || true

$compose run --rm -e ORIGEM="$origem" --entrypoint sh backup -c '
  set -eu
  pg_dump "$ORIGEM" --format=custom --no-owner --no-privileges --file /tmp/neon.dump
  echo "dump do Neon: $(du -h /tmp/neon.dump | cut -f1)"
  pg_restore --clean --if-exists --no-owner --no-privileges --dbname camarim /tmp/neon.dump
  psql -Atc "select (select count(*) from \"user\") as usuarios, (select count(*) from organization) as organizacoes, (select count(*) from evento) as eventos"
'
$compose run --rm migrar
$compose up -d
echo "✓ banco copiado. Confira login e eventos antes de apontar o domínio."
