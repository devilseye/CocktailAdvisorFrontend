import datetime as dt
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch
import trivy_refresh as refresh

NOW = dt.datetime(2027, 1, 2, 9, tzinfo=dt.timezone.utc)
OLD = NOW - dt.timedelta(days=2)
NEW = NOW - dt.timedelta(hours=1)


def materialize(path, kind, when, schema=None, nonempty=True):
    path.mkdir(parents=True, exist_ok=True)
    _, expected, filename, _, _ = refresh.SPEC[kind]
    (path / filename).write_bytes(b"fixture" if nonempty else b"")
    (path / "metadata.json").write_text(json.dumps({"Version": expected if schema is None else schema,
        "UpdatedAt": when.isoformat(), "NextUpdate": (when + dt.timedelta(days=1)).isoformat()}))


class RefreshTest(unittest.TestCase):
    def test_newest_remote_wins_over_cache_and_first_stale_mirror(self):
        for kind in refresh.SPEC:
            with self.subTest(kind=kind), tempfile.TemporaryDirectory() as root:
                cache = pathlib.Path(root)
                materialize(cache / kind, kind, OLD)
                visited = []
                def inspect(repo, tag):
                    idx = next(i for i,s in enumerate(refresh.SOURCES) if repo.startswith(s+"/"))
                    return "sha256:" + str(idx+1)*64, "sha256:" + str(idx+1)*64
                def fetch(binary, config, dest, kind, ref):
                    visited.append(ref)
                    when = NEW if ref.startswith(refresh.SOURCES[1]) else OLD
                    materialize(dest / kind, kind, when)
                    return True
                refresh.select(cache, kind, None, None, NOW, inspect, fetch)
                self.assertEqual(NEW, refresh.metadata(cache / kind, kind, NOW)[0])
                self.assertEqual(4, len(visited))

    def test_identical_layers_download_once_and_verified_cache_reused(self):
        with tempfile.TemporaryDirectory() as root:
            cache = pathlib.Path(root)
            calls = []
            def inspect(repo, tag):
                return "sha256:"+"a"*64, "sha256:"+"b"*64
            def fetch(binary, config, dest, kind, ref):
                calls.append(ref)
                materialize(dest / kind, kind, OLD)
                return True
            refresh.select(cache, "db", None, None, NOW, inspect, fetch)
            refresh.select(cache, "db", None, None, NOW, inspect, fetch)
            self.assertEqual(1, len(calls))
            (cache/"db"/"trivy.db").write_bytes(b"tampered")
            refresh.select(cache, "db", None, None, NOW, inspect, fetch)
            self.assertEqual(2, len(calls))

    def test_failed_sources_use_valid_newer_cache_never_downgrade(self):
        with tempfile.TemporaryDirectory() as root:
            cache = pathlib.Path(root)
            materialize(cache/"db", "db", NEW)
            calls = []
            def unavailable(repo, tag):
                raise OSError("unavailable")
            def fetch(binary, config, dest, kind, ref):
                calls.append(ref)
                if len(calls) == 1:
                    materialize(dest/kind, kind, OLD)
                    return True
                return False
            refresh.select(cache,"db",None,None,NOW,unavailable,fetch)
            self.assertEqual(4,len(calls))
            self.assertEqual(NEW,refresh.metadata(cache/"db","db",NOW)[0])

    def test_invalid_newer_candidate_never_selected(self):
        with tempfile.TemporaryDirectory() as root:
            cache = pathlib.Path(root)
            def fetch(binary, config, dest, kind, ref):
                materialize(dest/kind,kind,NEW,schema=0)
                return True
            with self.assertRaisesRegex(ValueError,"no usable DB"):
                refresh.select(cache,"db",None,None,NOW,lambda *_: ("sha256:"+"a"*64,"sha256:"+"b"*64),fetch)
            self.assertFalse((cache/"db").exists())

    def test_probe_fails_fallback_tag_and_no_db_is_fatal(self):
        with tempfile.TemporaryDirectory() as root:
            cache = pathlib.Path(root)
            seen = []
            def unavailable(*_):
                raise OSError("offline")
            def fetch(binary, config, dest, kind, ref):
                seen.append(ref)
                return False
            with self.assertRaisesRegex(ValueError,"no usable DB"):
                refresh.select(cache,"java-db",None,None,NOW,unavailable,fetch)
            self.assertEqual(4,len(seen))
            self.assertTrue(all(x.endswith(":1") for x in seen))

    def test_invalid_timestamps_and_empty_db(self):
        with tempfile.TemporaryDirectory() as root:
            p = pathlib.Path(root)
            materialize(p,"db",NOW+dt.timedelta(hours=2))
            with self.assertRaises(ValueError):
                refresh.metadata(p,"db",NOW)
            materialize(p,"db",NEW,nonempty=False)
            with self.assertRaises(ValueError):
                refresh.metadata(p,"db",NOW)

    def test_failed_and_losing_candidates_are_removed_before_next_download(self):
        with tempfile.TemporaryDirectory() as root:
            cache = pathlib.Path(root)
            seen = []
            def inspect(repo, tag):
                idx = next(i for i,s in enumerate(refresh.SOURCES) if repo.startswith(s+"/"))
                return "sha256:" + str(idx+1)*64, "sha256:" + str(idx+1)*64
            def fetch(binary, config, dest, kind, ref):
                earlier = [p for p in dest.parent.iterdir() if p != dest]
                self.assertLessEqual(len(earlier), 1)
                if seen and seen[-1] == 0:
                    self.assertEqual([], earlier)
                idx=len(seen);seen.append(idx)
                materialize(dest/kind,kind,NEW if idx==2 else OLD)
                return idx != 0
            refresh.select(cache,"db",None,None,NOW,inspect,fetch)
            self.assertEqual(NEW,refresh.metadata(cache/"db","db",NOW)[0])

    def test_manifest_digest_pins_exact_layer(self):
        manifest=json.dumps({"schemaVersion":2,"layers":[{"digest":"sha256:"+"a"*64}]}).encode()
        with patch.object(refresh,"get",return_value=manifest):
            pin,layer=refresh.probe("ghcr.io/aquasecurity/trivy-db",2)
        self.assertEqual("sha256:"+refresh.hashlib.sha256(manifest).hexdigest(),pin)
        self.assertEqual("sha256:"+"a"*64,layer)


if __name__ == "__main__":
    unittest.main()
