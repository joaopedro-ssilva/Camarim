#!/bin/sh
# Restaura um backup no banco. DESTRUTIVO: substitui os dados atuais.
#
#   restaurar.sh <arquivo-ou-nome> /caminho/da/chave-privada.txt
#
# <arquivo-ou-nome>: caminho de um .dump.age local, ou só o nome do arquivo no
# R2 (ex.: camarim-2026-11-18_0300.dump.age), baixado do BACKUP_DESTINO.
# A chave privada vem de FORA da VPS e é montada só para esta execução
# (ver docs/DEPLOY-VPS.md, "Restaurar um backup").
set -eu
[ -f /etc/backup.env ] && . /etc/backup.env

origem="${1:?informe o arquivo de backup}"
chave="${2:?informe o caminho da chave privada age}"
trabalho=$(mktemp -d)
trap 'rm -rf "$trabalho"' EXIT

if [ -f "$origem" ]; then
  cp "$origem" "$trabalho/backup.dump.age"
else
  case "${BACKUP_DESTINO:-}" in
    r2:*) rclone copyto ":s3:${BACKUP_DESTINO#r2:}/diarios/${origem}" "$trabalho/backup.dump.age" ;;
    *) cp "${BACKUP_DESTINO}/${origem}" "$trabalho/backup.dump.age" ;;
  esac
fi

age --decrypt --identity "$chave" "$trabalho/backup.dump.age" > "$trabalho/backup.dump"
echo "decifrado; restaurando em ${PGDATABASE} (substitui o que existe)…"
# --single-transaction: ou restaura tudo, ou nada. Falhar no meio deixaria o
# banco metade antigo, metade backup — o pior estado possível.
pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction \
  --dbname "$PGDATABASE" "$trabalho/backup.dump"
echo "restaurado. Rode o migrar de novo para refazer RLS, gatilhos e o papel da aplicação:"
echo "  docker compose -f compose.vps.yml --env-file .env.vps run --rm migrar"
