#!/bin/sh
# Deploy na VPS (docs/DEPLOY-VPS.md). Roda NA VPS, dentro do clone do repositório:
#
#   ./scripts/vps/deploy.sh
#
# Puxa o código, constrói as imagens (nativas ARM), sobe tudo. O compose garante a
# ordem: postgres saudável → migrar termina → app saudável → caddy.
# Se o app novo não ficar saudável, volta para a imagem anterior.
set -eu
cd "$(dirname "$0")/../.."

if [ ! -f .env.vps ]; then
  echo "Falta o .env.vps (modelo em .env.vps.example)." >&2
  exit 1
fi

compose="docker compose -f compose.vps.yml --env-file .env.vps"

echo "→ código"
git pull --ff-only

# A imagem que está no ar vira "anterior", para a volta.
if docker image inspect camarim-app >/dev/null 2>&1; then
  docker tag camarim-app camarim-app:anterior
fi

echo "→ imagens"
$compose build

echo "→ subindo"
if ! $compose up -d --remove-orphans --wait --wait-timeout 180; then
  echo "✗ o app novo não ficou saudável. Logs:" >&2
  $compose logs --tail 80 migrar app >&2 || true
  if docker image inspect camarim-app:anterior >/dev/null 2>&1; then
    echo "→ voltando para a imagem anterior" >&2
    docker tag camarim-app:anterior camarim-app
    # --no-deps: sem rodar o migrar novo de novo (pode ser ele o que falhou). O
    # código anterior convive com migration nova: ignora o que não conhece.
    $compose up -d --no-build --no-deps app
    $compose up -d --no-build --no-deps caddy
  fi
  exit 1
fi

$compose ps

# Cada build deixa a imagem velha sem nome e cache novo. O disco da Oracle grátis
# é dividido com o Minecraft: limpa o que não tem nome (a "anterior" tem, e fica)
# e o cache de build com mais de uma semana.
docker image prune -f >/dev/null
docker builder prune -f --filter until=168h >/dev/null

echo "✓ no ar: https://$(grep '^DOMINIO=' .env.vps | cut -d= -f2)"
