import assert from 'node:assert/strict';
import {verifyKnownLicense} from './verify-install-scripts.mjs';
import {readFileSync} from 'node:fs';
const bom=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(bom.bomFormat,'CycloneDX');
assert.equal(bom.metadata?.component?.name,'cocktail-advisor-frontend');
assert.ok(Array.isArray(bom.components) && bom.components.length>0, 'SBOM must include dependencies');
for(const component of bom.components) {
  assert.ok(component.licenses?.length,'Missing SBOM license metadata');
  for(const entry of component.licenses) verifyKnownLicense(entry.license?.id ?? entry.license?.name ?? entry.expression);
}
console.log('SBOM components with known license metadata: '+bom.components.length);
