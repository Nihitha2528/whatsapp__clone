'use strict';
// Builds ./dist for GitHub Pages: a copy of public/ plus a static config.js.
// Required env: SUPABASE_URL, SUPABASE_ANON_KEY, API_BASE_URL (your deployed Express backend, e.g. https://whatschat.onrender.com)
const fs = require('fs');
const path = require('path');

const need = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'API_BASE_URL'];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) { console.error(`Missing: ${missing.join(', ')}`); process.exit(1); }

const src = path.join(__dirname, '..', 'public');
const out = path.join(__dirname, '..', 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });
fs.writeFileSync(path.join(out, '.nojekyll'), '');
fs.writeFileSync(path.join(out, '404.html'), fs.readFileSync(path.join(out, 'index.html')));
fs.writeFileSync(
  path.join(out, 'config.js'),
  `window.APP_CONFIG=${JSON.stringify({
    supabaseUrl: process.env.SUPABASE_URL,
    supabaseKey: process.env.SUPABASE_ANON_KEY, // anon key is public by design; never put the service-role key here
    apiBase: process.env.API_BASE_URL.replace(/\/+$/, ''),
  })};\n`,
);
console.log('Built dist/ for GitHub Pages');
