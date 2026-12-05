# Coming-soon page for stylistscenter.com

A Cloudflare Worker that answers the bare domain and `www` (which it
redirects to the bare domain). The API (`api.`) and admin console
(`admin.`) are separate Railway services and never reach it.

Both DNS records are proxied placeholders (`AAAA 100::`) that only exist so
Cloudflare routes the requests to the Worker; there is no origin behind
them.

To change the page, edit `index.html`, then deploy:

```bash
CLOUDFLARE_API_TOKEN=<token> infra/cloudflare/coming-soon/deploy.sh
```

The token needs Workers Scripts: Edit on the account and Workers Routes:
Edit on the zone. Re-running is safe: it re-uploads the script and skips
routes that already exist.

When the app is in the stores, swap the two platform labels in `index.html`
for store links (or replace this Worker with a real site).
