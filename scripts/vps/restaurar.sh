#!/bin/sh
# Restaura um backup. DESTRUTIVO: substitui os dados atuais do banco.
#
#   ./scripts/vps/restaurar.sh <nome-do-backup-no-R2 ou caminho> <chave-privada-age>
#
# A chave privada NÃO mora na VPS: traga-a só para isto (scp) e apague depois.
# Para o app durante a restauração, para ninguém gravar no meio.
set -eu
cd "$(dirname "$0")/../.."
backup="${1:?informe o backup (nome no R2 ou caminho local)}"
chave="${2:?informe o arquivo da chave privada age}"
compose="docker compose -f compose.vps.yml --env-file .env.vps"

printf 'Isto SUBSTITUI os dados atuais pelos do backup %s. Digite RESTAURAR para seguir: ' "$backup"
read -r confirmacao
[ "$confirmacao" = "RESTAURAR" ] || { echo "cancelado"; exit 1; }

$compose stop app
# Se a restauração falhar, o pg_restore desfaz tudo (--single-transaction): o
# banco continua como estava, e o app volta no ar com os dados de antes.
trap 'echo "✗ restauração falhou — banco inalterado; religando o app"; $compose up -d app' EXIT
# Montagens como argumentos de verdade (set --), não numa string: um caminho
# com espaço viraria dois argumentos.
set -- -v "$(realpath "$chave"):/tmp/chave.txt:ro"
if [ -f "$backup" ]; then
  set -- "$@" -v "$(realpath "$backup"):/tmp/backup.dump.age:ro"
  backup=/tmp/backup.dump.age
fi
$compose run --rm "$@" --entrypoint sh backup -c "
  env | grep -E '^(PG|BACKUP_|RCLONE_)' | sed 's/^/export /; s/=\(.*\)\$/=\"\1\"/' > /etc/backup.env
  restaurar.sh '$backup' /tmp/chave.txt"
trap - EXIT
$compose run --rm migrar
$compose up -d app
echo "✓ restaurado e no ar"
