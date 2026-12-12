# Privacy policy draft

Written 8 Dec 2026 from what the app and API actually do (code on `main`, commit `5df82bc`). It replaces the
shorter draft in `docs/store-readiness.md`, which predates direct payments to stylists and Google Play billing.

How to use this file:

1. Fill in everything in **[brackets]**.
2. Read "Gaps to close" below. Each gap is something the policy would otherwise have to admit, or a
   promise the app doesn't yet keep. Fix them or keep the wording that discloses them.
3. Have it checked against Zimbabwe's Cyber and Data Protection Act [Chapter 12:07] by someone qualified.
   I'm not a lawyer; the legal points here are my understanding, not advice.
4. Paste the policy text into the admin console: **Terms and privacy → Privacy policy**. It then appears in
   the app and at `https://api.stylistscenter.com/legal/privacy`.

---

## The policy (paste from here)

**Stylists Center Privacy Policy**

Last updated: 12 December 2026

Stylists Center ("we", "us") runs the Stylists Center app, which connects clients with stylists, barbers,
beauty shops and agents in Zimbabwe. This policy explains what personal information we collect, why, who
can see it, and the choices you have.

**Who we are.** Stylists Center Incorporation (registration number 74936A0212026), 6 McChlery Avenue,
Eastlea, Harare, Zimbabwe. Contact us about privacy at info@stylistscenter.com or +263 71 149 6937.

### 1. What we collect

**When you create an account**

- Your name, email address and phone number.
- If you sign in with Google: the name and email address on your Google account. We never see your Google
  password.
- A profile photo, if you add one.

**When you use the app**

- **Location.** While the app is open, and only if you allow it, we use your phone's location to show
  stylists and shops near you, work out distances and delivery charges, and run trips to a booking. We
  don't collect your location when the app is closed or in the background. When you ask us to match you
  with a stylist, we save the location of that request.
- **Trips.** When you or your stylist travels to a booking, the traveller's live location is shared with
  the other person until arrival. We keep only the most recent point of each trip.
- **Bookings and orders.** What you book or buy, from whom, when, the price, any service fee, any coins
  used, and the address you choose for a shop delivery or collection.
- **Messages.** Chats with stylists, shops and clients, including photos and files you attach.
- **Reviews and reports.** Reviews you write, and reports you make about other users.
- **Wallet and rewards.** Coins you earn or use, referrals, and cash-out requests.

**If you offer services or sell (stylists, shops, agents)**

- Your public profile: business or display name, category, services and prices, portfolio and product
  photos, working hours, and your location on the map.
- The mobile money number you choose for clients to pay you directly.
- For shops: business name, registration number (if you give one), shop address and map location,
  photos of the premises, and a contact name and phone number.
- For verification: a photo of your ID document and a selfie, used only to confirm who you are.
- Platform fees and subscription payments you make to us.

**Payments you make to us**

- Stylists' platform fees and agents' subscriptions paid by mobile money or card are processed by our
  payment processor, Paynow. We receive the payment result and reference, and the mobile money
  number you paid from. We don't receive or store card numbers.
- Agent subscriptions bought in the Google Play version of the app are processed by Google Play. We receive
  the subscription status and order reference from Google, not your payment details.
- Payments recorded by our staff (cash or bank transfer) are logged with the amount, date and reference.

**From your device**

- A notification token, so we can send you notifications.
- Technical information when something goes wrong: the error, the app version, the type of device and
  operating system, and the screen you were on. Our crash reporting service, Sentry, may record a short
  replay of the screen before an error. Replays hide all text and images, so they show only layout and
  taps.
- Like any internet service, our servers receive your IP address with each request and keep it in
  short-term logs.

We don't use advertising, we don't track you across other apps or websites, and we don't sell your
personal information.

### 2. How we use it

| What we do                                                       | Why we're allowed to                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------ |
| Create and run your account; sign you in                         | To provide the service you asked for                   |
| Show nearby stylists and shops; work out distances and charges   | To provide the service (location only with permission) |
| Make bookings and orders; share trip progress                    | To provide the service                                 |
| Let you chat, review and report                                  | To provide the service                                 |
| Run wallets, coins, referrals, cash-outs, fees and subscriptions | To provide the service, and to keep financial records  |
| Verify stylists, shops and agents                                | Your consent, and keeping the platform safe            |
| Send booking, message, payment and account notifications         | To provide the service; you can turn them off          |
| Prevent fraud and abuse; act on reports; enforce our terms       | Keeping users and the platform safe                    |
| Fix crashes and improve the app                                  | Keeping the service working                            |
| Keep records required by tax and financial law                   | Legal obligation                                       |

### 3. What other users can see

- **Anyone using the app** can see a stylist's or shop's public profile: name, photos, services, prices,
  reviews, working hours and the stylist's payment number. Map pins show an area within a few hundred
  metres, not the exact location.
- **The person you book or buy from** sees your name, profile photo, the booking or order details, and the
  delivery address you choose. During a trip, the other person sees the traveller's live location.
- **Your reviews** are shown on the stylist's or shop's profile with your display name.
- **Agents** see the names of people who joined with their referral code.
- Your phone number and email address are not shown to other users.

### 4. Who we share it with

We share personal information only with these service providers, who process it for us under contract,
and only as needed:

- **Google Firebase**: sign-in.
- **Google Play**: agent subscriptions in the Play version of the app.
- **Paynow**: payments made to us by mobile money or card.
- **Expo and Google Firebase Cloud Messaging**: delivering notifications.
- **MapTiler**: maps and place search (receives the map area you view and what you search for).
- **Sentry**: crash and error reports.
- **Railway**: application and database hosting.
- **Cloudflare**: photo and file storage, backups, and our website.

We may also disclose information when the law requires it, to protect someone's safety, or as part of a
sale or reorganisation of our business, in which case this policy continues to apply.

### 5. Where your information is stored

Our servers and service providers are outside Zimbabwe, mainly in the United States. We use
providers that protect data with security measures comparable to those required in Zimbabwe, and we
transfer only what each provider needs.

### 6. How long we keep it

- **Your account information** is kept while your account is open.
- **When you delete your account**, we remove your name, email address, phone number, photos, ID documents,
  verification details, payment number, addresses and map location, notification tokens and sign-in, and
  we take down your stylist profile, shop details and products.
- **What we keep after deletion:**
  - Records of bookings, orders, payments, fees, coins and cash-outs, under the label "Deleted user", for
    five years, as tax and financial law requires.
  - Messages you sent stay visible to the person you were chatting with, shown as from "Deleted user".
  - Reviews you wrote stay on the stylist's or shop's profile, shown as by "Deleted user".
  - Reports about conduct, for safety reasons.
- **Backups** are kept for up to 30 days, then deleted.
- **Server logs** are kept for up to 30 days.

### 7. Your choices and rights

- **See and correct:** you can view and edit most of your information in the app. To get a copy of the
  information we hold about you, or to correct something you can't edit, contact us at info@stylistscenter.com.
  We'll reply within 30 days.
- **Location:** you can turn off location permission in your phone's settings at any time. You can still
  search by choosing an area by hand.
- **Notifications:** you can turn them off in your phone's settings.
- **Delete your account:** in the app, go to Profile → Delete account, or follow the steps at
  https://api.stylistscenter.com/delete-account. You'll need to finish or cancel any open bookings or
  orders first.
- **Object or withdraw consent:** you can withdraw consent you gave (for example to location access or
  verification) at any time. This doesn't affect what we did before.
- **Complain:** if you're unhappy with how we handle your information, contact us first. You can also
  complain to Zimbabwe's Data Protection Authority, POTRAZ (www.potraz.gov.zw).

### 8. Security

Information travels between the app and our servers over encrypted connections (HTTPS). ID documents and
private files are only available to the people allowed to see them. Staff access is limited by role, and every
change staff make is logged. No system is perfectly secure. If a breach affects your information, we will
tell you and the Data Protection Authority as the law requires.

### 9. Children

Stylists Center is for people aged 18 and over. We don't knowingly collect information from anyone
younger. If you believe a child has an account, contact us and we'll delete it.

### 10. Changes to this policy

When we change this policy we'll update the date at the top. For significant changes we'll also tell you
in the app before they take effect.

### 11. Contact

Stylists Center Incorporation, 6 McChlery Avenue, Eastlea, Harare, Zimbabwe. Privacy: info@stylistscenter.com.
Support: support@stylistscenter.com. Phone/WhatsApp: +263 71 149 6937.

---

## Gaps to close (from the code review)

Ranked by how much each matters. Each one is either a promise the app doesn't keep yet, or something the
policy has to disclose.

| #   | Gap                                                                                                                                                                                                                                                                                            | Why it matters                                                                                                                                                                      | Fix                                                                                                                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Fixed 8 Dec 2026** (commit 5753c18). **Account deletion leaves some personal data**: a stylist's or shop's map location and address, the stylist's payment phone number, and shop applications (registration number, premises photos, contact name and phone). (`user-lifecycle.service.ts`) | The policy promises removal of contact details and photos. A shop's premises photos and contact phone would survive. Play and the Data Protection Act both expect deletion to work. | Extend `tombstone()` to clear `paymentPhone`, profile location/address, and the vendor application's contact fields and photos. Small change with a test. **Recommended before launch.** |
| 2   | **Fixed 8 Dec 2026**: own server on Railway (`osrm`). **Routes use the public OSRM demo server** (`OSRM_BASE_URL` default `router.project-osrm.org`)                                                                                                                                           | Every route request sends a client's location to a third party you have no agreement with. Its usage policy also forbids production use, so it can block you without warning.       | Run your own OSRM, or use a paid routing API (MapTiler has none; OpenRouteService, GraphHopper and Mapbox do). Then name it in section 4.                                                |
| 3   | **Fixed 8 Dec 2026** (commit d28c7a8). **No age check.** The policy says 18+, but sign-up never asks.                                                                                                                                                                                          | Play's target-audience answer (18+) and the policy both assume you take some step.                                                                                                  | Add a "I'm 18 or older" checkbox to sign-up, alongside accepting the terms.                                                                                                              |
| 4   | **No automatic retention.** Search locations (`MatchRequest`), trips and old records stay forever. Backup lifecycle (30 days) is only suggested in RAILWAY.md.                                                                                                                                 | The Act expects data kept no longer than needed. The policy states periods you'd have to honour.                                                                                    | A nightly job to delete search requests and trip points after e.g. 90 days. Confirm the R2 lifecycle rule exists and match section 6 to it.                                              |
| 5   | **Copy and correction requests are manual.**                                                                                                                                                                                                                                                   | Fine at this size, but someone must own the inbox and the [30]-day reply.                                                                                                           | Name who handles [privacy email]. A data export button can come later.                                                                                                                   |

## Things only you can confirm

- **Company details** and a privacy contact. A separate address such as privacy@stylistscenter.com is best
  practice.
- ~~Which processor is live~~: **Paynow** (`PAYMENT_PROVIDER=paynow` on Railway, checked 10 Dec 2026).
- **Where the servers are**: filled in as the United States. Railway's deployment config names the
  `sfo` region (US West), _inferred from that config, confirm in the service's Settings → Region_. Files
  are in Cloudflare R2 with automatic location, which Cloudflare places near where the bucket was created.
- **Sentry**: keep its paragraph only if production builds have `EXPO_PUBLIC_SENTRY_DSN` set.
- **Legal record-keeping period** for financial records (often quoted as 6 years in Zimbabwe; check with
  your accountant).
- **POTRAZ registration**: my understanding is that the Act requires data controllers to register with
  POTRAZ and appoint a data protection officer. Check whether this applies to you and its status.

## What other documents this changes

- **Play Console Data safety** (`docs/play-console-app-content.md`): bookings and shop orders are no longer
  paid in the app, and the store description there needs the same correction.
- **Terms of use**: should match section 3 (what's public) and the 18+ rule.
