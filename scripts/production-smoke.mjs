import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
const root='dist/cocktail-advisor-frontend/browser';
const html=await readFile(join(root,'index.html'),'utf8');
assert.match(html,/<app-root\b/);
const bundles=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(x=>x[1]);
assert.ok(bundles.some(x=>x.endsWith('.js')) && bundles.some(x=>x.endsWith('.css')), 'Missing generated JS/CSS');
for(const file of bundles) {
  assert.match(file,/^[a-zA-Z0-9_.-]+$/,'Unexpected build reference');
  assert.ok((await stat(join(root,file))).size > 0,'Empty bundle');
}
for(const resource of ['cocktails','posts','barwares','glasswares']) {
  const data = JSON.parse(await readFile(join(root,'assets',resource+'.json'),'utf8'));
  assert.ok(Array.isArray(data)&&data.length>0,'Existing mock resource missing');
}
console.log('Production artifact smoke PASS: index, hashed bundles, all 4 existing mock resources (not proof of runtime/API functionality)');
