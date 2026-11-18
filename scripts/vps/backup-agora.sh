#!/bin/sh
# Um backup fora de hora — antes de um deploy arriscado, por exemplo.
#   ./scripts/vps/backup-agora.sh
set -eu
cd "$(dirname "$0")/../.."
docker compose -f compose.vps.yml --env-file .env.vps exec backup sh -c '. /etc/backup.env && backup.sh'
