import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
// Temporary Aqua publishing outage (2027-01-02); restore false after recovery.
const ALLOW_STALE_TRIVY_DB=true;
export function verifyTrivyDatabase(metadata,bytes,now=Date.now(),allowStale=ALLOW_STALE_TRIVY_DB) {
  assert.equal(metadata.Version,2,'Unexpected Trivy DB schema');
  assert.ok(bytes>0,'Empty vulnerability database');
  const updated=Date.parse(metadata.UpdatedAt), next=Date.parse(metadata.NextUpdate);
  assert.ok(Number.isFinite(updated)&&Number.isFinite(next)&&updated<=now&&next>updated,'Invalid Trivy DB timestamps');
  const stale=next<=now;
  assert.ok(!stale||allowStale,'Expired Trivy DB; NextUpdate='+metadata.NextUpdate);
  return stale;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const directory=process.argv[2]??'work/trivy-cache/db';
    const metadata=JSON.parse(readFileSync(directory+'/metadata.json','utf8'));
    const stale=verifyTrivyDatabase(metadata,statSync(directory+'/trivy.db').size);
    const detail='UpdatedAt='+metadata.UpdatedAt+' NextUpdate='+metadata.NextUpdate;
    if(stale) console.warn('WARNING: Trivy DB expired; temporary upstream outage exception; vulnerability coverage is not current. '+detail);
    else console.log('Fresh Trivy vulnerability DB: '+detail);
  } catch(error) {
    console.error('Trivy DB gate: '+error.message);process.exitCode=1;
  }
}
