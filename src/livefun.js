// =============================================================
// livefun.js — picks the newest fun file the game can find.
// The game and the editor both run this before anything else.
//
// 1. The fun file baked into the page when it was built (always there).
// 2. On the website, fun.json sitting next to the page. The editor's
//    "Publish to GitHub" button updates that file, so the website game
//    always gets the latest published monsters and items.
// 3. Right after you publish, the website takes about a minute to catch up.
//    The editor keeps a copy of what it just published in this browser, so
//    the game here uses it straight away instead of the old file.
// =============================================================
(function () {
  const JUST_PUBLISHED = 'newhack-fun-published';
  let fun = window.NH_FUN_BUILTIN, from = 'built-in';
  if (/^https?:$/.test(location.protocol)) {
    try {
      const x = new XMLHttpRequest();
      x.open('GET', 'fun.json?t=' + Date.now(), false);   // wait for it: the game needs it right away
      x.send();
      if (x.status === 200) {
        const f = JSON.parse(x.responseText);
        if (f && f.monsters && f.items && Array.isArray(f.shops)) { fun = f; from = 'website'; }
      }
    } catch (e) { /* no fun.json here (or offline): the baked-in one is fine */ }
  }
  try {
    const p = JSON.parse(localStorage.getItem(JUST_PUBLISHED) || 'null');
    if (p && p.fun) {
      const fresh = Date.now() - p.at < 15 * 60 * 1000;
      if (fresh && JSON.stringify(p.fun) !== JSON.stringify(fun)) { fun = p.fun; from = 'just published'; }
      else localStorage.removeItem(JUST_PUBLISHED);   // the website caught up (or it's old news)
    }
  } catch (e) { }
  window.NH_FUN_BUILTIN = fun;
  window.NH_FUN_FROM = from;
})();
