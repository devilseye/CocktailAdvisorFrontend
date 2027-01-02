import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function verifyTrivyDatabase(metadata,bytes,now=Date.now()) {
  assert.equal(metadata.Version,2,'Unexpected Trivy DB schema');
  assert.ok(bytes>0,'Empty vulnerability database');
  const updated=Date.parse(metadata.UpdatedAt), next=Date.parse(metadata.NextUpdate);
  assert.ok(Number.isFinite(updated)&&Number.isFinite(next)&&updated<=now&&next>updated,'Invalid Trivy DB timestamps');
  assert.ok(next>now,'Expired Trivy DB; NextUpdate='+metadata.NextUpdate);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const directory=process.argv[2]??'work/trivy-cache/db';
    const metadata=JSON.parse(readFileSync(directory+'/metadata.json','utf8'));
    verifyTrivyDatabase(metadata,statSync(directory+'/trivy.db').size);
    console.log('Fresh Trivy vulnerability DB: UpdatedAt='+metadata.UpdatedAt+' NextUpdate='+metadata.NextUpdate);
  } catch(error) {
    console.error('Trivy DB gate: '+error.message);process.exitCode=1;
  }
}
