#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p work/tools work/downloads
case "$(uname -s)/$(uname -m)" in
  Linux/x86_64) ;;
  *) echo "Use validated Linux x86_64 scanner releases in CI." >&2; exit 1 ;;
esac
install_release() {
  local repo="$1" version="$2" archive="$3" checksums="$4" binary="$5"
  local url="https://github.com/$repo/releases/download/v$version"
  curl --fail --location --retry 3 --output "work/downloads/$archive" "$url/$archive"
  curl --fail --location --retry 3 --output "work/downloads/$checksums" "$url/$checksums"
  (cd work/downloads && awk -v archive="$archive" '$2 == archive { print }' "$checksums" > "$archive.sha256" && test -s "$archive.sha256" && sha256sum --check "$archive.sha256")
  tar -xzf "work/downloads/$archive" -C work/tools "$binary"
}
install_release gitleaks/gitleaks 8.30.1 gitleaks_8.30.1_linux_x64.tar.gz gitleaks_8.30.1_checksums.txt gitleaks
install_release aquasecurity/trivy 0.75.0 trivy_0.75.0_Linux-64bit.tar.gz trivy_0.75.0_checksums.txt trivy
