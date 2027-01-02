import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyLockPolicy,verifyInstalledScripts} from './verify-install-scripts.mjs';
import {verifyTrivyDatabase} from './verify-trivy-db.mjs';
import {verifyLockCoverage,verifySecurityReports} from './verify-security-reports.mjs';

const manifest={allowScripts:{'sample@1.0.0':true}};
const lock={lockfileVersion:3,packages:{'':{name:'project'},'node_modules/sample':{version:'1.0.0',resolved:'https://registry.npmjs.org/sample/-/sample-1.0.0.tgz',integrity:'sha512-'+Buffer.alloc(64).toString('base64'),license:'MIT',hasInstallScript:true}}};
const mutate=(field,value)=>{const draft=structuredClone(lock);draft.packages['node_modules/sample'][field]=value;return draft;};
test('lock policy pins reviewed scripts and rejects stale/missing approvals',()=>{
  verifyLockPolicy(manifest,lock);
  assert.throws(()=>verifyLockPolicy({allowScripts:{}},lock),/Unreviewed/);
  assert.throws(()=>verifyLockPolicy({allowScripts:{sample:true}},lock),/Unreviewed/);
  assert.throws(()=>verifyLockPolicy(manifest,mutate('version','2.0.0')),/Unreviewed/);
  assert.throws(()=>verifyLockPolicy(manifest,mutate('hasInstallScript',false)),/Stale/);
});
test('lock policy denies foreign origins and absent integrity',()=>{
  assert.throws(()=>verifyLockPolicy(manifest,mutate('resolved','https://example.invalid/sample.tgz')),/Non-registry/);
  assert.throws(()=>verifyLockPolicy(manifest,mutate('integrity','')),/integrity/);
  assert.throws(()=>verifyLockPolicy(manifest,mutate('integrity','sha512-YWJj')),/integrity/);
  assert.throws(()=>verifyLockPolicy(manifest,mutate('license','UNKNOWN')),/license metadata/);
});
test('installed script audit fails closed on command failure and invalid reports',()=>{
  verifyInstalledScripts(()=>JSON.stringify({allowScripts:[]}));
  assert.throws(()=>verifyInstalledScripts(()=>{throw new Error('failed');}),/verification failed/);
  assert.throws(()=>verifyInstalledScripts(()=>JSON.stringify({})),/Unreviewed/);
  assert.throws(()=>verifyInstalledScripts(()=>JSON.stringify({allowScripts:['sample']})),/Unreviewed/);
});
const good={Results:[{Target:'package-lock.json',Class:'lang-pkgs',Packages:[{Name:'sample',Version:'1.0.0'}]}]};
test('security report validation fails closed for empties and findings',()=>{
  verifySecurityReports([],[],good,lock);
  assert.throws(()=>verifySecurityReports([],[],{Results:[]},lock),/lockfile analysis missing/);
  assert.throws(()=>verifySecurityReports([],[],{Results:[{Target:'package-lock.json',Class:'lang-pkgs',Packages:[]}]},lock),/lockfile analysis missing/);
  assert.throws(()=>verifySecurityReports(null,[],good,lock),/Invalid Gitleaks/);
  assert.throws(()=>verifySecurityReports([],[],{},lock),/incomplete/);
  assert.throws(()=>verifySecurityReports([{}],[],good,lock),/history findings/);
  assert.throws(()=>verifySecurityReports([],[],{Results:[{...good.Results[0],Vulnerabilities:[{Severity:'HIGH'}]}]},lock),/high\/critical/);
});

test('temporary Trivy exception accepts expired DB, strict mode and integrity reject invalid data',()=>{
  const now=Date.parse('2027-01-02T12:00:00Z');
  const metadata={Version:2,UpdatedAt:'2027-01-02T06:00:00Z',NextUpdate:'2027-01-03T06:00:00Z'};
  assert.equal(verifyTrivyDatabase(metadata,123,now),false);
  const expired={...metadata,NextUpdate:'2027-01-02T11:00:00Z'};
  assert.equal(verifyTrivyDatabase(expired,123,now,true),true);
  assert.throws(()=>verifyTrivyDatabase(expired,123,now,false),/Expired/);
  assert.throws(()=>verifyTrivyDatabase({...metadata,NextUpdate:'invalid'},123,now),/Invalid/);
  assert.throws(()=>verifyTrivyDatabase({...metadata,NextUpdate:metadata.UpdatedAt},123,now),/Invalid/);
  assert.throws(()=>verifyTrivyDatabase({...metadata,UpdatedAt:'2027-01-02T13:00:00Z'},123,now),/Invalid/);
  assert.throws(()=>verifyTrivyDatabase(metadata,0,now),/Empty/);
  assert.throws(()=>verifyTrivyDatabase({...metadata,UpdatedAt:'invalid'},123,now),/Invalid/);
  assert.throws(()=>verifyTrivyDatabase({...metadata,Version:1},123,now),/schema/);
});

test('scan coverage exactly matches all distinct package identities including nested scoped and optional dev packages',()=>{
  const fixture={lockfileVersion:3,packages:{
    '':{name:'project'},
    'node_modules/sample':{version:'1.0.0'},
    'node_modules/@scope/pkg':{version:'2.0.0',dev:true},
    'node_modules/sample/node_modules/@scope/pkg':{version:'2.0.0'},
    'node_modules/sample/node_modules/optional':{version:'3.0.0',dev:true,optional:true},
    'node_modules/@scope/pkg/node_modules/sample':{version:'4.0.0'},
  }};
  const packages=[
    {Name:'sample',Version:'1.0.0'},
    {Name:'@scope/pkg',Version:'2.0.0'},
    {Name:'optional',Version:'3.0.0'},
    {Name:'sample',Version:'4.0.0'},
  ];
  const row={Target:'package-lock.json',Class:'lang-pkgs',Packages:packages};
  assert.equal(verifyLockCoverage(fixture,[row]),4);
  assert.throws(()=>verifyLockCoverage(fixture,[{...row,Packages:packages.slice(0,3)}]),/missing=1/);
  assert.throws(()=>verifyLockCoverage(fixture,[{...row,Packages:[...packages,{Name:'fake',Version:'1.0.0'}]}]),/unexpected=1/);
  assert.throws(()=>verifyLockCoverage(fixture,[{...row,Packages:[...packages.slice(0,3),{Name:'sample',Version:'5.0.0'}]}]),/missing=1, unexpected=1/);
  assert.throws(()=>verifyLockCoverage(fixture,[{...row,Packages:[...packages.slice(0,3),{Name:'sample'}]}]),/Missing package version/);
  assert.throws(()=>verifyLockCoverage(fixture,[row,row]),/ambiguous/);
});
