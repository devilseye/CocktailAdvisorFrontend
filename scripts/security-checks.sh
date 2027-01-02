#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p work/reports
rm -f work/reports/{gitleaks-history,gitleaks-current,trivy-source}.json
result=0
run_check() {
  if "$@"; then return 0; else result=1; fi
}
run_check node scripts/gitleaks-config-regression.mjs
run_check work/tools/gitleaks git . --log-opts=--all --config .gitleaks.toml --redact --report-format json --report-path work/reports/gitleaks-history.json
run_check work/tools/gitleaks dir . --config .gitleaks-current.toml --redact --report-format json --report-path work/reports/gitleaks-current.json
if bash scripts/ensure-trivy-db.sh; then
  run_check node scripts/trivy-config-regression.mjs
  run_check work/tools/trivy fs --skip-db-update --list-all-pkgs --config trivy.yaml --cache-dir work/trivy-cache --format json --output work/reports/trivy-source.json .
  run_check node scripts/verify-trivy-db.mjs
  run_check node scripts/verify-security-reports.mjs
else
  result=1
fi
exit "$result"
