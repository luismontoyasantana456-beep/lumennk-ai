#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null || ! node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"; then
  echo "Lumennk necesita Node.js 22.13 o posterior. Instala la versión LTS desde https://nodejs.org/es/download y vuelve a abrir este archivo."
  command -v open >/dev/null && open https://nodejs.org/es/download
  read -r -p "Presiona Enter para cerrar."; exit 1
fi
if [ ! -d node_modules/express ]; then
  echo "Preparando Lumennk por primera vez. Tarda cerca de un minuto..."
  npm ci --omit=dev --no-audit --no-fund || { read -r -p "No se pudo instalar. Revisa tu internet. Enter para cerrar."; exit 1; }
fi
exec node --disable-warning=ExperimentalWarning server/index.js --open
