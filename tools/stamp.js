#!/usr/bin/env node
// Run this after changing any script, before pushing: `node tools/stamp.js`. (tools/smoke.js fails when it was forgotten.)
// Every script is loaded as name.js?v=<hash of all scripts>. GitHub Pages lets a browser keep a file for ten minutes, so without this a
// player who reloads just after a push gets the new page with some of the old scripts, which do not fit together: a black, dead game.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TAG = /(<script src="[\w-]+\.js)(?:\?v=\w+)?(")/g;
function stamp() {
  const names = [...read('index.html').matchAll(TAG)].map(m => m[1].slice('<script src="'.length)).concat('heal.js');
  const v = crypto.createHash('sha256').update(names.map(n => n + '\n' + read(n)).join('\n')).digest('hex').slice(0, 8);
  return { v, page: read('index.html').replace(TAG, `$1?v=${v}$2`), worker: read('sw.js').replace(/const V = '[^']*'/, `const V = '?v=${v}'`) };
}
module.exports = { stamp, current: () => { const s = stamp(); return s.page === read('index.html') && s.worker === read('sw.js'); } };
if (require.main === module) { const s = stamp(); fs.writeFileSync(path.join(ROOT, 'index.html'), s.page); fs.writeFileSync(path.join(ROOT, 'sw.js'), s.worker); console.log('scripts stamped ?v=' + s.v); }
