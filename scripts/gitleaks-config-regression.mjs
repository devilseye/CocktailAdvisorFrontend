import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const tool = resolve('work/tools/gitleaks');
const historyConfig = resolve('.gitleaks.toml');
const currentConfig = resolve('.gitleaks-current.toml');
const temporary = await mkdtemp(join(tmpdir(), 'ca-web-gitleaks-'));
const repo = join(temporary, 'repo');
const execute = (command,args) => spawnSync(command,args,{cwd:repo,encoding:'utf8',timeout:30000});
function git(...args) {
  const result = execute('git',args);
  assert.equal(result.status,0,'Disposable fixture Git command failed');
}
function fakeSecret() {
  // Known token shape, random synthetic bytes, never an actual credential.
  return 'gh'+'p_'+randomBytes(18).toString('hex');
}
async function scan(kind,config,name) {
  const report = join(temporary,name+'.json');
  const result=execute(tool,[kind,'.','--config',config,'--redact','--report-format','json','--report-path',report,
    ...(kind==='git'?['--log-opts=--all']:[])]);
  assert.equal(result.status,1,'Gitleaks must reject the synthetic fixture');
  const findings=JSON.parse(await readFile(report,'utf8'));
  assert.ok(Array.isArray(findings) && findings.length>0,'Expected scanner finding missing');
  return findings;
}
try {
  await mkdir(join(repo,'work'),{recursive:true});
  await mkdir(join(repo,'src','work'),{recursive:true});
  git('init','--quiet');
  await writeFile(join(repo,'.gitignore'),'work/\n');
  await writeFile(join(repo,'work','history-fixture.txt'),'fixture='+fakeSecret()+'\n');
  git('add','.gitignore');
  git('add','-f','work/history-fixture.txt');
  git('-c','user.name=security-regression','-c','user.email=fixture@example.invalid','commit','--quiet','-m','disposable secret fixture');
  const history = await scan('git',historyConfig,'history');
  assert.ok(history.some(row=>row.File === 'work/history-fixture.txt'),'Tracked ignored-path secret escaped history scan');

  await writeFile(join(repo,'src','work','nested-fixture.txt'),'fixture='+fakeSecret()+'\n');
  const current=await scan('dir',currentConfig,'current');
  assert.ok(current.some(row=>row.File.endsWith('src/work/nested-fixture.txt')),'Nested source secret escaped worktree scan');
  assert.ok(!current.some(row=>row.File === 'work/history-fixture.txt'),'Root generated directory was not excluded');
  console.log('Gitleaks config regression PASS: tracked ignored path found in history; nested source path found in worktree');
} finally {
  await rm(temporary,{recursive:true,force:true});
}
