/* global Response, URL, URLSearchParams, crypto, TextEncoder, console */
// Serves the "coming soon" page on the bare stylistscenter.com (and www), and
// collects Android test sign-ups into the D1 database bound as DB.
// The API and admin console live on their own subdomains on Railway and never
// reach this Worker. Deploy with ./deploy.sh; see README.md.
//
// Bindings: DB (D1), NOTIFY (send_email), and the secrets EXPORT_KEY,
// IP_SALT and NOTIFY_TO.
import { EmailMessage } from 'cloudflare:email';
import html from './index.html';
import logo from './logo.png';
import icon from './icon.png';
import { notifyNewTester } from './notify.js';

const assets = {
  '/logo.png': logo,
  '/icon.png': icon,
  '/favicon.ico': icon,
  '/apple-touch-icon.png': icon,
};

const securityHeaders = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'strict-transport-security': 'max-age=31536000',
};

// Sign-ups allowed from one IP address per hour. Generous for a shared
// connection (a salon's Wi-Fi), tight enough to stop a script filling the list.
const SIGNUPS_PER_IP_PER_HOUR = 10;
// RFC 5321 caps an address at 254 characters.
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...securityHeaders, 'content-type': 'application/json; charset=utf-8' },
  });
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Constant-time string comparison, so the export key can't be guessed byte by
// byte from response timing.
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readSignup(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const body = await request.json().catch(() => ({}));
    return { email: body.email, trap: body.website, viaForm: false };
  }
  const form = new URLSearchParams(await request.text());
  return { email: form.get('email'), trap: form.get('website'), viaForm: true };
}

async function signup(request, env, ctx) {
  if ((Number(request.headers.get('content-length')) || 0) > 2048) {
    return json({ ok: false, error: 'Request too large.' }, 413);
  }
  const { email: raw, trap, viaForm } = await readSignup(request);
  const done = (status, body) =>
    viaForm
      ? Response.redirect(
          new URL(`/?joined=${body.ok ? '1' : '0'}#test`, request.url).toString(),
          303,
        )
      : json(body, status);

  // Honeypot: a field people never see. Bots fill it; pretend it worked.
  if (trap) return done(200, { ok: true });

  const email = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return done(400, { ok: false, error: 'Please enter a valid email address.' });
  }

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const ipHash = await sha256Hex(`${env.IP_SALT}:${ip}`);
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM testers WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 hour')",
  )
    .bind(ipHash)
    .first('n');
  if (recent >= SIGNUPS_PER_IP_PER_HOUR) {
    return done(429, {
      ok: false,
      error: 'Too many sign-ups from this connection. Try again later.',
    });
  }

  // Signing up twice is not an error: the person is on the list either way.
  const inserted = await env.DB.prepare(
    'INSERT OR IGNORE INTO testers (email, ip_hash) VALUES (?, ?)',
  )
    .bind(email, ipHash)
    .run();
  // Only a genuinely new address is news. The email goes out after the
  // response, so it never slows the form or turns a saved sign-up into an error.
  if (inserted.meta?.changes === 1) {
    ctx.waitUntil(
      env.DB.prepare('SELECT COUNT(*) AS n FROM testers')
        .first('n')
        .then((total) => notifyNewTester(env, EmailMessage, email, total))
        .catch((error) => console.error('Tester notification failed:', error)),
    );
  }
  return done(200, { ok: true });
}

// One address per line, no header: the format Play Console's tester email
// lists accept as a CSV upload.
async function exportCsv(request, env, url) {
  const key = url.searchParams.get('key') || '';
  if (!env.EXPORT_KEY || !safeEqual(key, env.EXPORT_KEY)) {
    return new Response('Not found', { status: 404 });
  }
  const { results } = await env.DB.prepare('SELECT email FROM testers ORDER BY created_at').all();
  return new Response(results.map((r) => r.email).join('\n') + (results.length ? '\n' : ''), {
    headers: {
      ...securityHeaders,
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="stylists-center-testers.csv"',
      'cache-control': 'no-store',
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.hostname === 'www.stylistscenter.com') {
      url.hostname = 'stylistscenter.com';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === '/api/testers') {
      if (request.method !== 'POST') {
        return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
      }
      return signup(request, env, ctx);
    }
    if (url.pathname === '/testers.csv' && request.method === 'GET') {
      return exportCsv(request, env, url);
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }

    const asset = assets[url.pathname];
    if (asset) {
      return new Response(asset, {
        headers: {
          ...securityHeaders,
          'content-type': 'image/png',
          'cache-control': 'public, max-age=86400',
        },
      });
    }
    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /testers.csv\nAllow: /\n', {
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }

    // Every other path gets the page, with 404 for anything but the root so
    // search engines index only one URL.
    return new Response(html, {
      status: url.pathname === '/' ? 200 : 404,
      headers: {
        ...securityHeaders,
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    });
  },
};
