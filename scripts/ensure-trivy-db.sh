#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cache=work/trivy-cache
# Refresh/compare all official registries and a verified retained cache on every CI run.
python3 scripts/trivy_refresh.py --cache "$cache" --trivy work/tools/trivy --config trivy.yaml db
node scripts/verify-trivy-db.mjs "$cache/db"
