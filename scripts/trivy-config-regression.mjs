import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root = await mkdtemp(join(tmpdir(), 'ca-web-trivy-'));
try {
  const lock = JSON.stringify({
    name: 'scanner-regression', version: '1.0.0', lockfileVersion: 3,
    packages: { '': { name: 'scanner-regression', devDependencies: { lodash: '4.17.15' } },
      'node_modules/lodash': { version: '4.17.15', dev: true } }
  });
  await mkdir(join(root, 'work'));
  for (const dir of [root, join(root,'work')]) await writeFile(join(dir,'package-lock.json'),lock);
  const report = join(root, 'result.json');
  const result = spawnSync(resolve('work/tools/trivy'), [
    'fs', '--skip-db-update', '--config', resolve('trivy.yaml'), '--cache-dir', resolve('work/trivy-cache'),
    '--format', 'json', '--output', report, root
  ], { encoding: 'utf8', timeout: 180000 });
  assert.equal(result.status, 1, result.stderr);
  const findings = JSON.parse(await readFile(report,'utf8')).Results;
  assert.ok(findings.some(entry => entry.Target === 'package-lock.json' &&
    entry.Vulnerabilities?.some(v => v.PkgName === 'lodash' && ['HIGH','CRITICAL'].includes(v.Severity))));
  assert.ok(!findings.some(entry => entry.Target.startsWith('work/')));
  console.log('Trivy regression PASS: vulnerable dev dependency detected; work excluded');
} finally {
  await rm(root,{recursive:true,force:true});
}
