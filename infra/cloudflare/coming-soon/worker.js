/* global Response, URL */
// Serves the "coming soon" page on the bare stylistscenter.com (and www).
// The API and admin console live on their own subdomains on Railway and never
// reach this Worker. Deploy with ./deploy.sh; see README.md.
import html from './index.html';
import logo from './logo.png';
import icon from './icon.png';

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

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.hostname === 'www.stylistscenter.com') {
      url.hostname = 'stylistscenter.com';
      return Response.redirect(url.toString(), 301);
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
      return new Response('User-agent: *\nAllow: /\n', {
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
