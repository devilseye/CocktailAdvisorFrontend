import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function verifySecurityReports(history,current,source) {
  assert.ok(Array.isArray(history) && Array.isArray(current), 'Invalid Gitleaks reports');
  assert.equal(history.length,0,'Gitleaks history findings');
  assert.equal(current.length,0,'Gitleaks worktree findings');
  assert.ok(Array.isArray(source?.Results), 'Invalid or incomplete Trivy results');
  assert.ok(source.Results.some(row=>row.Target === 'package-lock.json' && row.Class === 'lang-pkgs' && Array.isArray(row.Packages) && row.Packages.length > 0), 'Trivy npm lockfile analysis missing');
  for (const row of source.Results) {
    for (const result of [...(row.Vulnerabilities ?? []), ...(row.Secrets ?? []), ...(row.Misconfigurations ?? [])]) {
      assert.ok(!['HIGH','CRITICAL'].includes(result.Severity), 'Trivy high/critical finding');
    }
  }
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reports=['gitleaks-history','gitleaks-current','trivy-source'].map(x=>JSON.parse(readFileSync('work/reports/'+x+'.json','utf8')));
  verifySecurityReports(...reports);
  console.log('Scanner report coverage: PASS');
}
