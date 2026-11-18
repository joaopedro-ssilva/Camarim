#!/bin/sh
# Agenda o backup e mantém o contêiner vivo.
#
# O crond não repassa as variáveis do contêiner para a tarefa: elas são gravadas
# num arquivo (só root lê) que o backup.sh carrega.
set -eu

env | grep -E '^(PG|BACKUP_|RCLONE_|TZ=)' | sed 's/^/export /; s/=\(.*\)$/="\1"/' > /etc/backup.env
chmod 600 /etc/backup.env

# 03h00 de Brasília, todo dia.
echo '0 3 * * * /usr/local/bin/backup.sh >> /proc/1/fd/1 2>&1' > /etc/crontabs/root

echo "backup agendado para 03h00 ($(date))"
exec crond -f -l 6
