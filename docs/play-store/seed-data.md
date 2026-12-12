# Seed and reviewer data on production

Created 10–12 Dec 2026 for Google Play review and store screenshots. **Remove or hide before the public
launch**: real users can see and try to book these. Passwords are not stored in the repo.

## Reviewer accounts (keep until Play approves the app)

| Account        | Email                                  | Notes                                                                      |
| -------------- | -------------------------------------- | -------------------------------------------------------------------------- |
| Client         | play-review-client@stylistscenter.com  | Rudo Review                                                                |
| Stylist + shop | play-review-stylist@stylistscenter.com | Tendai Review Styles, Avondale. Approved shop with 6 products (2 Vaseline) |
| Agent          | play-review-agent@stylistscenter.com   | Farai Review. Verification used placeholder "TEST ACCOUNT" images          |

## Seed stylists for the map (no photos)

All created with the Firebase admin key, email pre-verified, no real mailbox behind the address.

| Stylist                | Category     | Area           | Email                              |
| ---------------------- | ------------ | -------------- | ---------------------------------- |
| Rufaro Braids & Beauty | Hairdressing | Borrowdale     | seed-rufaro@stylistscenter.com     |
| Tinashe Cuts           | Barbering    | Harare CBD     | seed-tinashe@stylistscenter.com    |
| Nyasha Nails Studio    | Nails        | Mount Pleasant | seed-nyasha@stylistscenter.com     |
| Chiedza Natural Hair   | Hairdressing | Belgravia      | seed-chiedza@stylistscenter.com    |
| Kuda The Barber        | Barbering    | Avondale West  | seed-kuda@stylistscenter.com       |
| Tsitsi Glam Makeup     | Makeup       | Highlands      | seed-tsitsi@stylistscenter.com     |
| Farai Locs Lounge      | Hairdressing | Greendale      | seed-farai-locs@stylistscenter.com |
| Vimbai Wigs & Installs | Hairdressing | Milton Park    | seed-vimbai@stylistscenter.com     |

## Seed clients and Tendai's reviews

Four seed clients each have one finished booking with Tendai Review Styles and a review, giving a 4.75 rating
and 4 completed jobs. Each finished booking also created a cash payment record, a platform fee charged to
Tendai, and reward coins for the client. Remove or void these with the accounts.

| Client       | Email                                  | Booking           | Review |
| ------------ | -------------------------------------- | ----------------- | ------ |
| Mufaro C.    | seed-client-mufaro@stylistscenter.com  | Box braids        | 5      |
| Rumbidzai M. | seed-client-rumbi@stylistscenter.com   | Wash and blow-dry | 5      |
| Tanaka N.    | seed-client-tanaka@stylistscenter.com  | Cornrows          | 4      |
| Shamiso K.   | seed-client-shamiso@stylistscenter.com | Box braids        | 5      |

## Removing them

Suspend or delete each account in the admin console (Users), or ask Claude to delete them through the
app's own account deletion, which removes the stylist page from the map.
