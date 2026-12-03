'use strict';
require('dotenv').config();
const { z } = require('zod');

// Treat empty strings (e.g. "TURN_URL=") as "not set".
const clean = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));


/**
 * Configuration problem. Locally: print it and exit. On a host (a PORT is provided by the platform): keep a tiny
 * server alive that explains what is missing, so the live link shows a clear message instead of a generic
 * "application failed to respond" / 502 error.
 */
function failSetup(message) {
  if (!process.env.PORT) process.exit(1);
  const body = `<!doctype html><meta charset="utf-8"><title>WhatsChat - setup needed</title>` +
    `<body style="font-family:system-ui;max-width:640px;margin:48px auto;padding:0 16px"><h1>WhatsChat needs setup</h1>` +
    `<pre style="white-space:pre-wrap;background:#f4f4f4;padding:12px;border-radius:8px"></pre></body>`;
  const html = body.replace('<pre style="white-space:pre-wrap;background:#f4f4f4;padding:12px;border-radius:8px"></pre>',
    `<pre style="white-space:pre-wrap;background:#f4f4f4;padding:12px;border-radius:8px">${message.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`);
  require('http').createServer((req, res) => {
    if (req.url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":false,"setup":"incomplete"}'); return; }
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
  }).listen(Number(process.env.PORT));
  // Park this module's loader so server.js never runs with a bad config.
  throw Object.assign(new Error('setup incomplete'), { setupServerRunning: true });
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  // Hosts like Render/Railway/Fly put a proxy in front of the app; without this, rate limiting and client IPs break.
  TRUST_PROXY: z.coerce.number().int().min(0).default(process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.FLY_APP_NAME || process.env.NODE_ENV === 'production' ? 1 : 0),
  CORS_ORIGINS: z.string().default(''),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(500).default(50),
  TURN_URL: z.string().optional(),
  TURN_USERNAME: z.string().optional(),
  TURN_CREDENTIAL: z.string().optional(),
});

const parsed = schema.safeParse(clean);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  const msg = `Invalid environment configuration:\n${lines}\n\nCopy .env.example to .env (local) or set these variables in your hosting dashboard.`;
  console.error(`\n${msg}\n`);
  failSetup(msg);
}

const env = parsed.data;
if (/YOUR_PROJECT|YOUR_SUPABASE/i.test(env.SUPABASE_URL + env.SUPABASE_ANON_KEY)) {
  const msg = '.env still contains placeholder values. Put your real SUPABASE_URL and SUPABASE_ANON_KEY (Supabase dashboard -> Project Settings -> API), then restart.';
  console.error(`\n${msg}\n`);
  failSetup(msg);
}
module.exports = {
  ...env,
  isProd: env.NODE_ENV === 'production',
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  maxUploadBytes: env.MAX_UPLOAD_MB * 1024 * 1024,
  mediaBucket: 'chat-media',
};
