#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cache=work/trivy-cache
# Validate cached/downloaded DB. The verifier warns on expiration during the upstream outage.
if node scripts/verify-trivy-db.mjs "$cache/db"; then exit 0; fi
for repo in mirror.gcr.io/aquasec/trivy-db:2 ghcr.io/aquasecurity/trivy-db:2; do
  rm -rf "$cache/db"
  if work/tools/trivy image --config trivy.yaml --cache-dir "$cache" --db-repository "$repo" --download-db-only &&
    node scripts/verify-trivy-db.mjs "$cache/db"; then
    exit 0
  fi
  echo "No valid DB from $repo; trying the next official source if available" >&2
done
echo "Trivy DB validity cannot be established" >&2
exit 1
