#!/bin/sh
# Um backup agora: pg_dump (formato custom) → cifrado com a chave PÚBLICA age →
# destino. A chave privada não está na VPS: quem invadir a máquina, ou só o
# bucket, não lê os backups.
#
# Destino:
#   BACKUP_DESTINO=r2:<bucket>   → Cloudflare R2 (credenciais em RCLONE_S3_*)
#   BACKUP_DESTINO=/caminho      → pasta (teste; NÃO é backup de verdade se for a
#                                  mesma máquina)
set -eu
[ -f /etc/backup.env ] && . /etc/backup.env

if [ -z "${BACKUP_CHAVE_PUBLICA:-}" ]; then
  echo "BACKUP_CHAVE_PUBLICA vazia: sem chave, o backup sairia legível. Abortado." >&2
  exit 1
fi
if [ -z "${BACKUP_DESTINO:-}" ]; then
  echo "BACKUP_DESTINO vazio. Abortado." >&2
  exit 1
fi

carimbo=$(date +%Y-%m-%d_%H%M)
arquivo="camarim-${carimbo}.dump.age"
temporario="/tmp/${arquivo}"
trap 'rm -f "$temporario"' EXIT

pg_dump --format=custom --no-owner --no-privileges | age --recipient "$BACKUP_CHAVE_PUBLICA" > "$temporario"
tamanho=$(du -h "$temporario" | cut -f1)

case "$BACKUP_DESTINO" in
  r2:*)
    remoto=":s3:${BACKUP_DESTINO#r2:}/diarios"
    rclone copyto "$temporario" "${remoto}/${arquivo}"
    rclone delete --min-age "${BACKUP_RETENCAO_DIAS:-30}d" "$remoto"
    ;;
  *)
    mkdir -p "$BACKUP_DESTINO"
    cp "$temporario" "${BACKUP_DESTINO}/${arquivo}"
    find "$BACKUP_DESTINO" -name 'camarim-*.dump.age' -mtime +"${BACKUP_RETENCAO_DIAS:-30}" -delete
    ;;
esac

echo "backup ok: ${arquivo} (${tamanho}) em ${BACKUP_DESTINO} — $(date)"
