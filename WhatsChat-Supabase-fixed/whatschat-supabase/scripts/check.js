'use strict';
// Cross-platform syntax check (works on Windows, macOS, Linux; no find/xargs needed).
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const targets = ['server.js'];
const walk = (dir) => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) walk(rel);
    else if (e.name.endsWith('.js')) targets.push(rel);
  }
};
['src', 'public/js', 'test', 'scripts'].forEach(walk);

let failed = 0;
for (const f of targets) {
  const r = spawnSync(process.execPath, ['--check', path.join(root, f)], { encoding: 'utf8' });
  if (r.status !== 0) { failed += 1; console.error(`FAIL ${f}\n${r.stderr}`); }
}
console.log(`${targets.length - failed}/${targets.length} files OK`);
process.exit(failed ? 1 : 0);
