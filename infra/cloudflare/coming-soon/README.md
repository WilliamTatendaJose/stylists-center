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

## Android test sign-ups

The page's "Try it early on Android" form posts to `/api/testers`, which stores
the email in the D1 database `stylistscenter-testers` (table in `schema.sql`).
Protections: a hidden honeypot field, address validation, and at most 10
sign-ups per connection per hour. IP addresses are stored only as a salted
SHA-256 hash, for that limit.

To add sign-ups to Play: download
`https://stylistscenter.com/testers.csv?key=<EXPORT_KEY>` (one address per
line, the format Play Console takes), then in Play Console → Testing →
Closed testing → Alpha → Testers, upload it to the email list. The file
always holds everyone who has signed up; re-uploading people already on the
list is harmless. Each tester then opts in at
https://play.google.com/apps/testing/zw.co.stylistscenter.app ("Become a
tester"); only opted-in testers count towards Play's 12-tester requirement.

Secrets, set in the Cloudflare dashboard (Workers → this Worker → Settings →
Variables and Secrets), never committed:

- `EXPORT_KEY`: the key for the CSV link. Anyone with it can download every
  address, so share it only with whoever manages testers. To rotate it, set a
  new value; the old link stops working at once.
- `IP_SALT`: random value for hashing IP addresses.

The Play opt-in link in `index.html` only works for addresses already on the
testers list.

### Email when someone signs up

Each new sign-up (not repeats) sends a short email with the tester's address,
the running total and a link to the internal testing track in Play Console, so
you can add them to the testers list. The whole list comes attached as
`stylists-center-testers.csv`, in the same one-address-per-line format as the
export link, so you can upload it to Play Console's email list instead of typing. It is sent through Cloudflare Email
Routing via the `NOTIFY` send_email binding that `deploy.sh` attaches.

It stays off until the recipient is set:

1. In the Cloudflare dashboard, Email Routing → Destination addresses, add the
   address that should get the emails and click the link Cloudflare sends it.
   Email Routing can only deliver to verified destinations.
2. Set the recipient as a Worker secret (it is kept out of this repo):
   `wrangler secret put NOTIFY_TO --name stylistscenter-coming-soon`.

To change the recipient, verify the new address and set `NOTIFY_TO` again. To
turn notifications off, delete the `NOTIFY_TO` secret. A failed send is logged
and never blocks the sign-up.
