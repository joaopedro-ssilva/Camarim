# Backup diário do banco (docs/DEPLOY-VPS.md): pg_dump → cifrado com age →
# Cloudflare R2 (ou pasta local, para teste), guardando BACKUP_RETENCAO_DIAS.
#
# Postgres 16, a MESMA versão do banco: pg_dump de outra versão maior recusa
# ou produz dump que o servidor não lê.
FROM postgres:16-alpine
RUN apk add --no-cache age rclone tzdata
COPY backup.sh restaurar.sh entrada.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/backup.sh /usr/local/bin/restaurar.sh /usr/local/bin/entrada.sh
ENTRYPOINT ["/usr/local/bin/entrada.sh"]
