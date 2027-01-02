import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

// Inventory observed in the approved baseline; new/missing values require explicit review,
// not an automatic legal conclusion about licensing or attribution.
const licenseInventory = new Set([
  '(Apache-2.0 AND BSD-3-Clause)', '0BSD', 'Apache-2.0', 'BSD-2-Clause',
  'BSD-3-Clause', 'BlueOak-1.0.0', 'CC-BY-4.0', 'CC0-1.0', 'ISC', 'MIT', 'MIT-0', 'MPL-2.0',
]);
export function verifyKnownLicense(license) {
  assert.ok(licenseInventory.has(license),'Unreviewed or missing license metadata: '+String(license));
}

export function verifyLockPolicy(manifest, lock) {
  assert.equal(lock.lockfileVersion,3,'Expected lockfile v3');
  assert.ok(lock.packages && Object.keys(lock.packages).length > 1,'Empty dependency lock');
  const approvals = manifest.allowScripts;
  assert.ok(approvals && !Array.isArray(approvals) && typeof approvals === 'object','Missing install-script approvals');
  const seen = new Set();
  for(const [path,row] of Object.entries(lock.packages)) {
    if(!path) continue;
    const target = new URL(row.resolved);
    assert.ok(target.protocol === 'https:' && target.hostname === 'registry.npmjs.org' && !target.username && !target.password,'Non-registry dependency');
    assert.match(row.integrity ?? '',/^sha512-[A-Za-z0-9+/]{86}==$/,'Dependency integrity missing or unsupported');
    assert.equal(Buffer.from(row.integrity.slice(7),'base64').length,64,'Invalid SHA-512 metadata');
    verifyKnownLicense(row.license);
    if(row.hasInstallScript) {
      const name = path.slice(path.lastIndexOf('node_modules/')+'node_modules/'.length);
      const key = name+'@'+row.version;
      assert.ok(Object.hasOwn(approvals,key) && typeof approvals[key] === 'boolean','Unreviewed dependency install script: '+key);
      seen.add(key);
    }
  }
  for(const key of Object.keys(approvals)) {
    assert.ok(seen.has(key),'Stale or unversioned install approval: '+key);
  }
}
export function verifyInstalledScripts(run = execFileSync) {
  let result;
  try {
    result=JSON.parse(run('npm',['install-scripts','ls','--json'],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']}));
  } catch { throw new Error('Install-script policy verification failed'); }
  if(!Array.isArray(result?.allowScripts)||result.allowScripts.length!==0) throw new Error('Unreviewed dependency install scripts');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    verifyLockPolicy(JSON.parse(readFileSync('package.json','utf8')),JSON.parse(readFileSync('package-lock.json','utf8')));
    if(!process.argv.includes('--lock-only')) verifyInstalledScripts();
    console.log('Install-script policy and lockfile: PASS');
  } catch(error) { console.error(error.message);process.exitCode=1; }
}
