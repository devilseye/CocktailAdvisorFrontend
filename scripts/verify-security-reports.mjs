import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

function identity(name, version) {
  assert.equal(typeof name, 'string', 'Invalid package name in scan inventory');
  assert.match(name, /^(?:@[^/@]+\/)?[^/@]+$/, 'Invalid package name in scan inventory');
  assert.ok(typeof version === 'string' && version.length > 0, 'Missing package version in scan inventory');
  return name + '@' + version;
}

export function verifyLockCoverage(lock, rows) {
  assert.equal(lock?.lockfileVersion, 3, 'Expected npm lockfile v3');
  assert.ok(lock.packages && typeof lock.packages === 'object', 'Missing lockfile package inventory');
  const expected = new Set();
  for (const [path, pkg] of Object.entries(lock.packages)) {
    if (!path) continue; // Root manifest is not an installed dependency.
    assert.ok(path.startsWith('node_modules/'), 'Unsupported lockfile package path: ' + path);
    const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    expected.add(identity(name, pkg.version));
  }
  assert.ok(expected.size > 0, 'Empty lockfile dependency inventory');
  assert.equal(rows.length, 1, 'Trivy npm lockfile analysis missing or ambiguous');
  assert.ok(Array.isArray(rows[0].Packages) && rows[0].Packages.length > 0, 'Trivy npm lockfile analysis missing packages');
  const scanned = new Set(rows[0].Packages.map(pkg => identity(pkg.Name, pkg.Version)));
  const missing = [...expected].filter(pkg => !scanned.has(pkg));
  const extra = [...scanned].filter(pkg => !expected.has(pkg));
  assert.ok(missing.length === 0 && extra.length === 0,
    'Trivy package-lock coverage mismatch: missing=' + missing.length + ', unexpected=' + extra.length
    + '; examples: ' + [...missing, ...extra].slice(0, 8).join(', '));
  return expected.size;
}

export function verifySecurityReports(history,current,source,lock) {
  assert.ok(Array.isArray(history) && Array.isArray(current), 'Invalid Gitleaks reports');
  assert.equal(history.length,0,'Gitleaks history findings');
  assert.equal(current.length,0,'Gitleaks worktree findings');
  assert.ok(Array.isArray(source?.Results), 'Invalid or incomplete Trivy results');
  const count = verifyLockCoverage(lock, source.Results.filter(row => row.Target === 'package-lock.json' && row.Class === 'lang-pkgs'));
  for (const row of source.Results) {
    for (const result of [...(row.Vulnerabilities ?? []), ...(row.Secrets ?? []), ...(row.Misconfigurations ?? [])]) {
      assert.ok(!['HIGH','CRITICAL'].includes(result.Severity), 'Trivy high/critical finding');
    }
  }
  return count;
}

if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reports=['gitleaks-history','gitleaks-current','trivy-source'].map(x=>JSON.parse(readFileSync('work/reports/'+x+'.json','utf8')));
  const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
  const count=verifySecurityReports(...reports,lock);
  console.log('Scanner report coverage: PASS ('+count+' distinct lockfile name@version identities)');
}
