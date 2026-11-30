// Tests the editor's "Publish to GitHub" button against a pretend GitHub,
// and that the website game loads the published fun.json.
// Run: python3 build_standalone.py && node test/publish.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const wrap = (f) => '<!doctype html><html><head><meta charset="utf-8"></head><body>' + fs.readFileSync(path.join(ROOT, f), 'utf8') + '</body></html>';
const results = []; const check = (ok, what) => { results.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + what); };
(async () => {
  const srcText = fs.readFileSync(path.join(ROOT, 'src/fun.json'), 'utf8');
  // The website's fun.json has one extra monster the built page doesn't know about
  const site = JSON.parse(srcText);
  site.monsters.siteslime = { ...site.monsters.newt, name: 'site slime' };
  let siteText = JSON.stringify(site);

  // ---- a pretend GitHub ----
  const gh = { key: 'github_pat_GOOD123', head: 'c1', commits: { c1: { tree: 't1' } }, files: { t1: { 'src/fun.json': siteText } }, n: 1, calls: [], moveOnce: false };
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.128.0/**', r => { const p = r.request().url().split('three@0.128.0/')[1]; r.fulfill({ path: path.join(ROOT, 'node_modules/three', p), contentType: 'text/javascript' }); });
  await ctx.route('https://fonts.**', r => r.abort());
  await ctx.route('http://game.local/index.html', r => r.fulfill({ body: wrap('dist/index.html'), contentType: 'text/html' }));
  await ctx.route('http://game.local/editor.html', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'dist/editor.html'), 'utf8'), contentType: 'text/html' }));
  await ctx.route('http://game.local/fun.json*', r => r.fulfill({ body: siteText, contentType: 'application/json' }));
  await ctx.route('https://api.github.com/**', async r => {
    const req = r.request(), url = new URL(req.url()), m = req.method(), p = url.pathname.replace('/repos/TheBestSellers/NewHack', '');
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    gh.calls.push(m + ' ' + p);
    const send = (status, obj) => r.fulfill({ status, body: JSON.stringify(obj), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
    const auth = req.headers()['authorization'];
    if (auth !== 'Bearer ' + gh.key) return send(gh.forbid ? 403 : 401, { message: 'Bad credentials' });
    if (m === 'GET' && p === '/git/ref/heads/main') return send(200, { object: { sha: gh.head } });
    if (m === 'GET' && p.startsWith('/git/commits/')) return send(200, { tree: { sha: gh.commits[p.split('/').pop()].tree } });
    if (m === 'GET' && p === '/contents/src/fun.json') { const t = gh.files[gh.commits[url.searchParams.get('ref')].tree]['src/fun.json']; return send(200, { content: Buffer.from(t).toString('base64') }); }
    if (m === 'POST' && p === '/git/trees') {
      const files = { ...gh.files[body.base_tree] }; for (const e of body.tree) files[e.path] = e.content;
      const same = Object.keys(files).length === Object.keys(gh.files[body.base_tree]).length && Object.keys(files).every(k => files[k] === gh.files[body.base_tree][k]);
      if (same) return send(201, { sha: body.base_tree });
      const sha = 't' + (++gh.n); gh.files[sha] = files; return send(201, { sha });
    }
    if (m === 'POST' && p === '/git/commits') { const sha = 'c' + (++gh.n); gh.commits[sha] = { tree: body.tree, parent: body.parents[0], message: body.message }; return send(201, { sha }); }
    if (m === 'PATCH' && p === '/git/refs/heads/main') {
      if (gh.moveOnce) {   // someone else pushed in the meantime
        gh.moveOnce = false;
        const t = 't' + (++gh.n); const other = JSON.parse(gh.files[gh.commits[gh.head].tree]['src/fun.json']);
        other.monsters.latecomer = { ...other.monsters.newt, name: 'latecomer' };
        gh.files[t] = { 'src/fun.json': JSON.stringify(other) }; const c = 'c' + (++gh.n); gh.commits[c] = { tree: t }; gh.head = c;
        return send(422, { message: 'Update is not a fast forward' });
      }
      if (gh.commits[body.sha].parent !== gh.head) return send(422, { message: 'Update is not a fast forward' });
      gh.head = body.sha; return send(200, { object: { sha: body.sha } });
    }
    return send(404, { message: 'Not Found' });
  });

  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.type() === 'error' && !/401|403|422/.test(m.text())) errors.push('console: ' + m.text()); });

  // ---- the editor loads the website's fun file ----
  await page.goto('http://game.local/editor.html');
  await page.waitForTimeout(300);
  check(await page.evaluate(() => window.NH_FUN_FROM === 'website' && !!BASE.monsters.siteslime), 'editor uses the website fun.json');
  check(/game website uses/.test(await page.textContent('#status')), 'status says it is the website fun file');

  // nothing changed yet: no Publish
  await page.click('#publish');
  check(await page.isHidden('#pubGo') && /no changes/.test(await page.textContent('#pubWhat')), 'nothing to publish when nothing changed');
  await page.click('#pubClose');

  // ---- change the newt, remove the jackal ----
  await page.fill('#search', 'newt'); await page.click('.entry[data-k="newt"]');
  await page.fill('input[type=number][data-k="freq"]', '50');
  await page.fill('#search', 'jackal'); await page.click('.entry[data-k="jackal"]'); await page.click('#remove');
  await page.fill('#search', '');

  await page.click('#publish');
  check(/2 changes/.test(await page.textContent('#pubWhat')) && await page.isVisible('#pubKey'), 'publish asks for a key and counts 2 changes');
  await page.fill('#pubKey', 'hello'); await page.click('#pubGo');
  check(/doesn't look like a GitHub key/.test(await page.textContent('#pubMsg')), 'junk key is caught before GitHub');

  await page.fill('#pubKey', 'github_pat_WRONG'); await page.click('#pubGo');
  await page.waitForSelector('#pubMsg.bad');
  check(/didn't accept that key/.test(await page.textContent('#pubMsg')) && await page.evaluate(() => !localStorage.getItem('newhack-github-key')), 'bad key: clear message, key not kept');

  gh.forbid = true; gh.key = 'github_pat_OTHER';
  await page.fill('#pubKey', 'github_pat_WRONG2'); await page.click('#pubGo');
  await page.waitForSelector('#pubMsg.bad');
  check(/Read and write/.test(await page.textContent('#pubMsg')), 'key without access: says how to fix it');
  gh.forbid = false; gh.key = 'github_pat_GOOD123';

  // meanwhile someone else adds a monster on GitHub, and pushes again mid-publish
  { const t = gh.files[gh.commits[gh.head].tree]; const f = JSON.parse(t['src/fun.json']); f.monsters.remotebat = { ...f.monsters.newt, name: 'remote bat' }; gh.files.tR = { 'src/fun.json': JSON.stringify(f) }; gh.commits.cR = { tree: 'tR' }; gh.head = 'cR'; }
  gh.moveOnce = true;
  await page.fill('#pubKey', 'github_pat_GOOD123'); await page.click('#pubGo');
  await page.waitForSelector('#pubMsg.ok', { timeout: 5000 }).catch(() => {});
  const msg = await page.textContent('#pubMsg');
  check(/Published!/.test(msg), 'publish succeeds: ' + msg.trim().slice(0, 60));
  await page.screenshot({ path: path.join(ROOT, 'test/editor-publish.png') });
  const tree = gh.files[gh.commits[gh.head].tree];
  const pub = JSON.parse(tree['src/fun.json'] || '{}');
  check(tree['src/fun.json'] === tree['docs/fun.json'], 'src/fun.json and docs/fun.json both updated, the same');
  check(pub.monsters.newt.freq === 50, 'published newt has the change');
  check(pub.monsters.jackal && pub.monsters.jackal.freq === 0 || !pub.monsters.jackal, 'published jackal removed (or never appears)');
  check(!!pub.monsters.remotebat && !!pub.monsters.latecomer && !!pub.monsters.siteslime, 'things added on GitHub meanwhile are kept');
  check(/^Fun file: changed newt; removed jackal/.test(gh.commits[gh.head].message), 'commit message: ' + gh.commits[gh.head].message.split('\n')[0]);
  check(await page.evaluate(() => localStorage.getItem('newhack-github-key') === 'github_pat_GOOD123'), 'good key remembered in this browser');
  check(await page.evaluate(() => !localStorage.getItem('newhack-fun')) && /No changes yet/.test(await page.textContent('#status')), 'editor now shows no unpublished changes');

  // publishing again without changes: nothing to do
  await page.click('#pubClose'); await page.click('#publish');
  check(await page.isVisible('#pubHaveKey') && await page.isHidden('#pubGo'), 'second time: key remembered, nothing to publish');
  await page.click('#pubClose');

  // ---- the game, before the website catches up, uses what was just published ----
  const game = await ctx.newPage();
  await game.goto('http://game.local/index.html'); await game.waitForTimeout(1500);
  check(await game.evaluate(() => window.NH_FUN_FROM === 'just published' && NH.MONSTERS.newt.freq === 50 && !!NH.MONSTERS.remotebat), 'game in this browser uses the just-published file');
  // ---- once the website has it, the game loads it from there ----
  siteText = tree['docs/fun.json'];
  await game.reload(); await game.waitForTimeout(1500);
  check(await game.evaluate(() => window.NH_FUN_FROM === 'website' && NH.MONSTERS.newt.freq === 50 && !localStorage.getItem('newhack-fun-published')), 'game loads the published fun.json from the website');

  // ---- the formatter writes src/fun.json exactly as it is ----
  check(await page.evaluate((t) => formatFun(JSON.parse(t)) === t, srcText), 'publishing keeps the one-entry-per-line layout');

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
  console.log(results.filter(Boolean).length + ' of ' + results.length + ' checks pass');
  await browser.close();
  process.exit(results.every(Boolean) && !errors.length ? 0 : 1);
})();
