# Play Console: App content and listing answers

Drafts for each task on the Play Console dashboard, written 8 Dec 2026 from what the app's code does.
Things only you can supply are in **[brackets]**. Notes marked _Check_ are my reading, not Google's ruling.

Public pages the forms ask for (served by the API, outside `/v1`):

- Privacy policy: `https://api.stylistscenter.com/legal/privacy`
- Account deletion: `https://api.stylistscenter.com/delete-account`

_Check before submitting:_ open the privacy page in a browser. Its text comes from the console's
**Terms and privacy** page. If it still says "…will be published here before launch", paste in the draft
policy from `docs/store-readiness.md` first. Play rejects placeholder policies.

## Submission order (10 Dec 2026)

Play Console has no API for the App content forms, so these are filled in by hand. Work top to bottom;
each item points to its section below.

1. **Publish the privacy policy first.** Fill the brackets in `docs/privacy-policy.md`, paste it into the
   admin console's Terms and privacy page, then open `https://api.stylistscenter.com/legal/privacy` and
   check it shows. Then section 1.
2. **Create the three reviewer accounts** on a phone and give them sample data (section 2).
3. Sections 3–9 in the order the dashboard lists them: Ads, Content rating, Target audience, Data safety,
   Government apps, Financial features, Health.
4. **Category and contact details** (section 10). Needs a support email.
5. **Store listing** (section 11). Graphics are in `docs/play-store/`:
   - `play-icon-512.png`: app icon, 512 × 512, from the app's own icon.
   - `feature-graphic-1024x500.png`: feature graphic, 1024 × 500, no transparency.
   - Phone screenshots (2–8, at least 1080 px on the short side): take them on a phone from the Play
     build, with the reviewer accounts' sample data. Play requires screenshots to show the real app.
6. **Send for review.** Publishing overview → Send changes for review. A new release on a closed or
   production track goes to review; internal testing releases are not reviewed in the same way.
   _Check:_ personal developer accounts created after 13 Nov 2023 must run a closed test with at least
   12 opted-in testers for 14 days before they can apply for production. Organisation accounts are exempt.

---

## 1. Set privacy policy

**Privacy policy URL:** `https://api.stylistscenter.com/legal/privacy`

## 2. Sign-in details (App access)

Choose **All or some functionality is restricted**, then add one set of instructions per account.

Reviewers can't receive SMS or use your Google account, so give them **email + password** accounts. The
app supports email sign-up (Sign up → email). Create the accounts on a phone with the store build, not
in the console, so they're ordinary accounts.

| Name            | Username                               | Password                | Instructions                                                                                                                                                                       |
| --------------- | -------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client account  | play-review-client@stylistscenter.com  | (not in repo, see chat) | Open the app, tap Sign in, choose email, enter these details. Browse stylists near Harare, open a stylist, book a service, and use the Market tab.                                 |
| Stylist account | play-review-stylist@stylistscenter.com | (not in repo, see chat) | Same sign-in. A stylist in Avondale, Harare with services, a portfolio and an approved shop with four products, so the stylist dashboard, bookings, shop and chat can be reviewed. |
| Agent account   | play-review-agent@stylistscenter.com   | (not in repo, see chat) | Same sign-in. Profile → Agent shows the agent subscription, sold through Google Play Billing (product agent_fee).                                                                  |

Add under "Any other information":

> The app serves Zimbabwe; content is around Harare. Location permission is used only while the app is
> open, to show nearby stylists. Clients pay stylists and shops directly for real-world services and
> goods; the app doesn't take those payments. Stylists pay their platform fees through a local payment
> processor. The only digital purchase, the agent subscription, uses Google Play Billing.

Before submitting, give each account sample data: the stylist needs services and a location near
Harare, and at least one shop needs a product. The agent account doesn't need an active subscription;
the reviewer can see the purchase screen.

## 3. Ads

**No, my app does not contain ads.** (No ad SDK is in the app.)

## 4. Content rating

Category: **All other app types**. Email: **support@stylistscenter.com**.

| Question (paraphrased)                      | Answer  | Why                                                                                                 |
| ------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------- |
| Violence, blood, fear                       | No      |                                                                                                     |
| Sexual content or nudity                    | No      | _Check:_ make sure portfolio photos are moderated (Reviews/Reports queue)                           |
| Profanity or crude humour                   | No      |                                                                                                     |
| Drugs, alcohol, tobacco                     | No      |                                                                                                     |
| Gambling or simulated gambling              | No      | Agent coins are rewards, not prizes from chance                                                     |
| Users can interact or exchange content      | **Yes** | In-app chat with attachments, and public reviews                                                    |
| Shares the user's location with other users | **Yes** | During a booked trip, whoever is travelling (client or stylist) shares live location with the other |
| Allows purchases of digital goods           | **Yes** | The agent subscription                                                                              |
| Unrestricted internet access (a browser)    | No      | The app opens only payment and legal pages                                                          |

Expected result: roughly Everyone / PEGI 3 with "Users interact", "Shares location", "In-app purchases".

## 5. Target audience and content

- Target age groups: **18 and over** only.
- "Could the app unintentionally appeal to children?" **No.**
- Reason, if asked: a booking marketplace with real-money payments, for adults.

Choosing only 18+ keeps the app out of the Families policy.

## 6. Data safety

**Overview answers**

- Does your app collect or share any of the required user data types? **Yes**
- Is all user data encrypted in transit? **Yes** (HTTPS only)
- Which account creation methods? **Username and password** and **OAuth (Google)**
- Can users request deletion? **Yes**, delete account URL: `https://api.stylistscenter.com/delete-account`
  (also in the app: Profile → Delete account)

**Data types.** "Shared" is **No** throughout. Play doesn't count as sharing what goes to the stylist or
shop a person books, since the person chooses that. It also doesn't count service providers that process
data for you (payment processor, Firebase, Sentry, hosting).

| Play category            | Data type                    | Collected | Required or optional | Purposes                                                             |
| ------------------------ | ---------------------------- | --------- | -------------------- | -------------------------------------------------------------------- |
| Location                 | Approximate location         | Yes       | Optional             | App functionality                                                    |
| Location                 | Precise location             | Yes       | Optional             | App functionality                                                    |
| Personal info            | Name                         | Yes       | Required             | App functionality, Account management                                |
| Personal info            | Email address                | Yes       | Required             | Account management, Developer communications                         |
| Personal info            | User IDs                     | Yes       | Required             | Account management                                                   |
| Personal info            | Address                      | Yes       | Optional             | App functionality (shop delivery address)                            |
| Personal info            | Phone number                 | Yes       | Required             | App functionality, Account management                                |
| Financial info           | Purchase history             | Yes       | Required             | App functionality                                                    |
| Financial info           | Other financial info         | Yes       | Optional             | App functionality (mobile money number for payments and cash-outs)   |
| Messages                 | Other in-app messages        | Yes       | Optional             | App functionality                                                    |
| Photos and videos        | Photos                       | Yes       | Optional             | App functionality, Fraud prevention (ID and selfie for verification) |
| Files and docs           | Files and docs               | Yes       | Optional             | App functionality (chat attachments)                                 |
| App activity             | Other user-generated content | Yes       | Optional             | App functionality (reviews, reports)                                 |
| App info and performance | Crash logs                   | Yes       | Required             | Analytics                                                            |
| App info and performance | Diagnostics                  | Yes       | Required             | Analytics                                                            |
| Device or other IDs      | Device or other IDs          | Yes       | Optional             | App functionality (push notification token)                          |

Notes:

- **Card details are not collected by the app.** Card payments happen on the processor's own page in a
  browser tab, so don't declare "Credit or debit card number".
- **Crash logs and diagnostics:** these come from Sentry, which is on only in builds made with a Sentry
  DSN. Sentry replays mask all text and images, and it is set not to send personal data. _Check:_ if
  production builds have no DSN, you can drop these two rows. Declaring them anyway is the safe side.
- "Processed ephemerally": answer **No** for all; the data is stored.

## 7. Government apps

**No.** The app isn't developed by or for a government.

## 8. Financial features

_Check: this one is a judgment call._ The app is a booking marketplace, but it has two money features:

- Clients pay stylists and shops directly (cash, or the stylist's own mobile money number). The app
  doesn't handle that money. Stylists pay their platform fees to Stylists Center through a licensed
  processor (Paynow).
- Stylists, shops and agents have an earnings balance they can cash out to mobile money. There's no top-up
  and no sending money to other users.

**Changed 12 Dec 2026, after Play rejected the closed test:** declare **"My app doesn't provide any financial
features"**. Declaring "Digital wallet" (the earlier choice) made Play reject the app under the Play Console
Requirements policy, because apps with that feature may only be published from an organization account,
and this is an individual account.

Why "none" is accurate: the app never holds users' money. Clients pay providers directly, platform fees go
through Paynow, and coins are a loyalty and referral rewards programme funded by Stylists Center. Clients
can only spend their coins in the app. Agents can redeem reward coins for a payout from Stylists Center,
the same as a referral bonus. There is no top-up, no stored balance bought by the user, and no sending
money between users.

If the client later wants a real wallet (users adding money, or paying each other), the app must move to
an organization account first (needs a D-U-N-S number for Stylists Center Incorporation).

## 9. Health

**None.** No health features: beauty and hair services aren't health apps under Play's definition.

## 10. App category and contact details

- App or game: **App**
- Category: **Lifestyle** (client's choice, 12 Dec 2026)
- Tags: Beauty, Hair, Booking
- Email: **support@stylistscenter.com**
- Phone: **+263 71 149 6937**
- Website: `https://stylistscenter.com` (optional)

## 11. Store listing

**App name** (30 max): `Stylists Center`

**Short description** (80 max, 79 used):

> Book stylists, barbers and beauty shops near you in Zimbabwe. Chat, book, shop.

**Full description** (4,000 max):

> Stylists Center connects you with stylists, barbers, braiders, nail techs and beauty shops near you
> in Zimbabwe.
>
> **For clients**
> • Find stylists and shops near you on the map, with prices, photos and reviews
> • Book a service at your stylist's place or at home, and follow the trip live on the map
> • Chat with your stylist before and after a booking
> • Shop hair, beauty and grooming products from local shops, with delivery or collection
> • Pay your stylist or shop directly, in cash or by mobile money
> • Leave reviews and report anything that isn't right
>
> **For stylists and shops**
> • Get a profile with your services, prices, portfolio and working hours
> • Receive bookings and orders, and chat with clients
> • Get verified to build trust
> • Track your earnings and cash out to mobile money
>
> **Agents**
> Agents earn rewards for bringing stylists and clients to Stylists Center.
>
> Style. Connect. Grow.

Bookings and shop orders are paid directly to the stylist or shop, so the listing doesn't promise in-app
payment protection.

**Graphics** (you'll need to make these):

- App icon: 512 × 512 PNG (from `apps/mobile/assets/icon.png`, resized)
- Feature graphic: 1024 × 500 PNG or JPG
- Phone screenshots: 2–8, between 320 and 3,840 px on each side. Suggested set: map of nearby stylists,
  a stylist profile, booking, chat, shop, wallet.
