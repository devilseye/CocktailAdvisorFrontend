#!/usr/bin/env python3
"""Select the newest valid Trivy DB from official registries and the retained cache."""
import argparse
import datetime as dt
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import tempfile
import urllib.error
import urllib.parse
import urllib.request

SOURCES = ("ghcr.io/aquasecurity", "mirror.gcr.io/aquasec",
           "public.ecr.aws/aquasecurity", "docker.io/aquasec")
SPEC = {"db": ("trivy-db", 2, "trivy.db", "--db-repository", "--download-db-only"),
        "java-db": ("trivy-java-db", 1, "trivy-java.db", "--java-db-repository", "--download-java-db-only")}
DIGEST = re.compile(r"sha256:[0-9a-f]{64}")
ACCEPT = "application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json"
TOKEN_HOSTS = {"ghcr.io", "auth.docker.io", "public.ecr.aws", "mirror.gcr.io"}
STAMP = ".ca-db-selection.json"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def get(url, headers=None):
    request = urllib.request.Request(url, headers=headers or {})
    with urllib.request.build_opener(NoRedirect).open(request, timeout=8) as response:
        data = response.read(1024 * 1024 + 1)
        if len(data) > 1024 * 1024:
            raise ValueError("oversized registry response")
        return data


def probe(repository, tag):
    """Anonymous small manifest probe; exact identical DB layers need only one download."""
    host, path = repository.split("/", 1)
    api_host = "registry-1.docker.io" if host == "docker.io" else host
    url = f"https://{api_host}/v2/{path}/manifests/{tag}"
    headers = {"Accept": ACCEPT}
    try:
        raw = get(url, headers)
    except urllib.error.HTTPError as error:
        if error.code != 401:
            raise
        challenge = error.headers.get("WWW-Authenticate", "")
        if not challenge.lower().startswith("bearer "):
            raise ValueError("unsupported registry authentication") from None
        parts = dict(re.findall(r'(\w+)="([^"]*)"', challenge))
        realm = urllib.parse.urlsplit(parts.get("realm", ""))
        if (realm.scheme != "https" or realm.hostname not in TOKEN_HOSTS or realm.username
                or realm.password or realm.port not in (None, 443)):
            raise ValueError("unexpected token endpoint") from None
        query = urllib.parse.parse_qsl(realm.query, keep_blank_values=True)
        query.extend((key, parts[key]) for key in ("service", "scope") if key in parts)
        token_url = urllib.parse.urlunsplit((realm.scheme, realm.netloc, realm.path,
                                           urllib.parse.urlencode(query), ""))
        token_json = json.loads(get(token_url))
        token = token_json.get("token") or token_json.get("access_token")
        if not isinstance(token, str) or not token:
            raise ValueError("anonymous registry token missing")
        raw = get(url, {**headers, "Authorization": "Bearer " + token})
    manifest = json.loads(raw)
    layers = manifest.get("layers")
    if manifest.get("schemaVersion") != 2 or not isinstance(layers, list) or len(layers) != 1:
        raise ValueError("unexpected DB OCI manifest")
    layer = layers[0].get("digest", "")
    if not DIGEST.fullmatch(layer):
        raise ValueError("invalid DB layer digest")
    return "sha256:" + hashlib.sha256(raw).hexdigest(), layer


def metadata(directory, kind, now):
    _, schema, name, _, _ = SPEC[kind]
    value = json.loads((directory / "metadata.json").read_text())
    if value.get("Version") != schema or not (directory / name).is_file() or (directory / name).stat().st_size <= 0:
        raise ValueError("DB schema or file invalid")
    dates = tuple(dt.datetime.fromisoformat(value[k].replace("Z", "+00:00")) for k in ("UpdatedAt", "NextUpdate"))
    if (any(x.tzinfo is None for x in dates) or dates[0] > now + dt.timedelta(minutes=5)
            or dates[1] <= dates[0]):
        raise ValueError("invalid DB timestamps")
    return dates


def hash_file(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def receipt(directory, kind, layer):
    return {"layer": layer, "db": hash_file(directory / SPEC[kind][2]),
            "metadata": hash_file(directory / "metadata.json")}


def cached_layer(directory, kind):
    try:
        record = json.loads((directory / STAMP).read_text())
        layer = record.get("layer", "")
        if DIGEST.fullmatch(layer) and receipt(directory, kind, layer) == record:
            return layer
    except (ValueError, OSError, TypeError, AttributeError):
        pass
    return None


def download(binary, config, directory, kind, reference):
    _, _, _, repo_flag, download_flag = SPEC[kind]
    return subprocess.run([str(binary), "image", "--config", str(config), "--cache-dir", str(directory),
                           repo_flag, reference, download_flag], check=False, timeout=180).returncode == 0


def select(cache, kind, binary, config, now=None, inspect=probe, fetch=download):
    """Probe each source, transfer each distinct layer once, and never downgrade a valid cache."""
    now = now or dt.datetime.now(dt.timezone.utc)
    cache.mkdir(parents=True, exist_ok=True)
    destination = cache / kind
    name, tag, _, _, _ = SPEC[kind]
    best = None
    known = set()
    try:
        dates = metadata(destination, kind, now)
        layer = cached_layer(destination, kind)
        if (destination / STAMP).exists() and not layer:
            raise ValueError("retained DB provenance checksum mismatch")
        best = (dates, destination, "retained cache")
        if layer:
            known.add(layer)
    except (ValueError, OSError, KeyError, TypeError, AttributeError):
        pass
    with tempfile.TemporaryDirectory(prefix="refresh-", dir=cache) as scratch:
        root = pathlib.Path(scratch)
        for index, source in enumerate(SOURCES):
            repository = f"{source}/{name}"
            layer = None
            reference = f"{repository}:{tag}"
            try:
                manifest, layer = inspect(repository, tag)
                if layer in known:
                    print(f"Trivy {kind}: {repository}: already verified identical layer", flush=True)
                    continue
                reference = f"{repository}@{manifest}"
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                print(f"WARNING: Trivy {kind}: manifest unavailable at {repository}; trying official tag", flush=True)
            stage = root / str(index)
            stage.mkdir()
            try:
                if not fetch(binary, config, stage, kind, reference):
                    raise ValueError("download failed")
                candidate = stage / kind
                dates = metadata(candidate, kind, now)
                if layer:
                    (candidate / STAMP).write_text(json.dumps(receipt(candidate, kind, layer)))
                    known.add(layer)
                print(f"Trivy {kind}: {repository}: UpdatedAt={dates[0].isoformat()} NextUpdate={dates[1].isoformat()}", flush=True)
                if best is None or dates > best[0] or (dates == best[0] and best[1] == destination and not cached_layer(destination, kind)):
                    if best is not None and best[1] != destination:
                        shutil.rmtree(best[1].parent)
                    best = (dates, candidate, repository)
            except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.TimeoutExpired):
                print(f"WARNING: Trivy {kind}: unavailable or invalid DB at {repository}", flush=True)
            finally:
                # A DB can be several GiB unpacked. Keep only the current best candidate.
                if best is None or best[1].parent != stage:
                    shutil.rmtree(stage, ignore_errors=True)
        if best is None:
            raise ValueError(f"Trivy {kind}: no usable DB from cache or official registries")
        dates, candidate, origin = best
        if candidate != destination:
            backup = root / "previous"
            if destination.exists():
                destination.rename(backup)
            try:
                candidate.rename(destination)
            except OSError:
                if backup.exists():
                    backup.rename(destination)
                raise
        print(f"Trivy {kind}: selected newest available DB from {origin}: "
              f"UpdatedAt={dates[0].isoformat()} NextUpdate={dates[1].isoformat()}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=pathlib.Path, required=True)
    parser.add_argument("--trivy", type=pathlib.Path, required=True)
    parser.add_argument("--config", type=pathlib.Path, required=True)
    parser.add_argument("kinds", choices=SPEC, nargs="+")
    args = parser.parse_args()
    try:
        for kind in args.kinds:
            select(args.cache.resolve(), kind, args.trivy.resolve(), args.config.resolve())
    except (ValueError, OSError) as exc:
        parser.exit(1, f"Trivy refresh failed: {exc}\n")


if __name__ == "__main__":
    main()
