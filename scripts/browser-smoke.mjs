import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
const run = promisify(execFile);
const browser = process.env.CHROME_BIN;
assert.ok(browser, 'CHROME_BIN must point to a verified Chromium/Chrome executable');
const root = resolve('dist/cocktail-advisor-frontend/browser');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server = createServer(async (req,res)=>{
  try {
    const path = resolve(root, '.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path !== root && !path.startsWith(root+sep)) {res.writeHead(403).end();return;}
    // Local test server only: clean URLs use SPA fallback; missing asset URLs do not.
    const file = extname(path) ? path : resolve(root,'index.html');
    const content = await readFile(file);
    res.writeHead(200, {'Content-Type': types[extname(file)]??'application/octet-stream'});
    res.end(content);
  } catch {
    if(!res.headersSent) res.writeHead(404);
    res.end();
  }
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
const origin = 'http://127.0.0.1:'+server.address().port;
try {
  const pages=[
    ['/', 'app-ca-post-panel','Uno'],
    ['/cocktails','app-ca-cocktails-panel','Uno'],
    ['/cocktails/1','app-ca-cocktail-details','Uno'],
    ['/cocktails/not-found','app-ca-cocktails-panel','Uno'],
    ['/barwares','app-ca-barware-details','Шейкер'],
    ['/glasswares','app-ca-glassware-details','Стопарик'],
    ['/','app-ca-post-panel','Uno','390,844'],
    ['/cocktails/1','app-ca-cocktail-details','Uno','390,844'],
  ];
  const sandbox = process.env.CA_BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : [];
  for(const [url,component,content,size='1440,900'] of pages) {
    const {stdout} = await run(browser,['--headless','--dump-dom','--disable-gpu','--disable-background-networking','--window-size='+size,
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--virtual-time-budget=5000',
      ...sandbox,origin+url],{encoding:'utf8',timeout:30000,maxBuffer:2*1024*1024});
    assert.ok(stdout.includes('<'+component), 'Expected '+component+' at '+url);
    assert.ok(stdout.includes(content), 'Existing mock content did not render at '+url);
    if(url==='/cocktails/1') assert.ok(!stdout.includes('<app-ca-cocktails-panel'),'Detail route fell back to list');
    console.log('Real browser PASS '+size+' '+url);
  }
} finally {
  await new Promise(resolve=>server.close(resolve));
}
