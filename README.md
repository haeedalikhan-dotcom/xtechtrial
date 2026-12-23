# XTECH Pakistan website

A complete online store: storefront, cart, checkout (Cash on Delivery and advance bank transfer, with optional gift wrapping), order confirmation page, a returns / warranty claim form, and an admin dashboard.

It has **no npm dependencies**. It needs only **Node.js 22.5 or newer** (it uses Node's built-in SQLite). Data is stored in one file, `data/xtech.db`, and uploaded photos in `data/uploads/`.

## 1. Your admin access (orders, products, prices)

Yes: the site has a private dashboard at **`https://your-site/admin`**. Only you can open it. From there you can:

- see every order, change its status, add notes and confirm bank payments
- add, edit, hide or delete products, change prices, colours, storage options and photos
- edit the announcement bar, trust cards, About page (including the founder card), FAQ and policies
- change bank accounts, the free-delivery switch, the bank transfer discount and the gift wrapping fee
- review customer claims and reply to them

**How to get your login**

1. On your host, set two settings (environment variables) **before the first start**:
   - `ADMIN_EMAIL`: the email you will sign in with
   - `ADMIN_PASSWORD`: a long password you choose
2. Start the site. The admin account is created automatically the first time it starts.
3. Open `/admin` and sign in. Change the password under **Account** in the dashboard.

Good to know:

- The account is created **only once**. Changing `ADMIN_PASSWORD` later does not change it; use **Account** in the dashboard instead.
- If you leave `ADMIN_PASSWORD` out, a random password is printed once in the host's log (the console output). Use that, then change it.
- Never share the password. Anyone who has it can see customer orders.

## 2. Run it on your computer

```
cd xtech-site
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='choose-a-long-password' npm start
```

Open http://localhost:3000 for the store and http://localhost:3000/admin for the dashboard.

## 3. Settings (environment variables)

| Name | What it does |
| --- | --- |
| `PORT` | Port to listen on (default 3000) |
| `DATA_DIR` | Where the database and uploads live (default `./data`). Point this at a persistent disk when hosting |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First-run admin account (see section 1) |
| `GOOGLE_PLACES_API_KEY` | Optional. Lets the store pull your real Google reviews (see section 5). Kept on the server only |

## 4. Hosting

The store needs a host that runs Node.js and keeps a **persistent disk** (for `data/`). Good fits: a small VPS, Railway, Render or Fly.io with a volume. **Vercel and Netlify will not work as they are**, because they do not keep files between requests. Put the site behind HTTPS (the host or Cloudflare normally does this); the admin cookie then becomes Secure automatically.

Back up the `data/` folder regularly. It holds every order and claim.

## 5. What you manage in the dashboard

- **Orders:** search, filter, change status, internal notes, set the delivery charge for Cash on Delivery orders. Advance bank transfer orders wait at *Awaiting Payment Verification* until you press **Mark Payment Confirmed**. The site never claims to verify a receipt automatically. Each order records the policy version the customer accepted.
- **Claims:** problems customers report from `/support/claim`. Photos are visible only to you. You set the status and write updates the customer sees on their private claim page.
- **Products:** prices, compare-at (crossed-out) prices, variants (colour, storage), availability, photos, descriptions and SEO fields. A photo can be tied to one option value (for example "Ceramic Pink") so only that colour's photos show when the customer picks it.
  - **Warranty** (in each product): choose manufacturer, supplier or XTECH warranty with its duration, or "no warranty". A product with nothing confirmed shows "Warranty not confirmed". All Dyson units (not accessories) are set to *Official Manufacturer Warranty, 2 years*.
  - **Bulk availability** (Products screen): mark a whole category in stock or unavailable in one action.
  - **PS5 controllers** are one listing, *Sony PS5 DualSense Wireless Controller*, with a **Colour / Edition** option. Each option has its own price and photo. Alpine Green and Galactic Purple have no photo yet and are marked unavailable. **Nintendo Switch 2** and the three **Sony PULSE** headsets are listed as in stock with their photos; their prices are the reference prices plus PKR 5,000. Switch any of them off under Products if you run out.
- **Site content:** announcement bar messages, hero, trust cards, promo banner, About (including the founder card and LinkedIn link), FAQ, policies, Instagram gallery. Contact details, including the Instagram and Facebook links, are under **Contact details and site info**.
- **Warranty wording:** the warranty status is not shown next to the price or in the cart. It is stated in each product's *Returns and warranty* section, and in the warranty policy pages. There is no policy tick-box at checkout. You set it per product in the admin (Products > Warranty).
- **Founder photo:** Haeed's photo is on the About page. To change it, use the founder photo link under *Site content > About*.
- **Discount codes:** create percentage or fixed-amount codes, with an optional minimum spend, a cap for percentage codes, a usage limit and start and end dates (Pakistan time). Customers enter the code at checkout. It only reduces the product subtotal, never delivery or gift wrapping, and it is checked again on the server when the order is placed. A cancelled order gives its use back. Orders show the code and amount saved.
- **Google reviews:** the store pulls your reviews with the official Google Places API and shows each one under the matching product (for example a review mentioning "Airwrap" appears on the Dyson Airwrap listings, one mentioning "Ray-Ban Meta" on the Meta glasses). Add your **Place ID** in *Google reviews* and set `GOOGLE_PLACES_API_KEY` on the server. It refreshes about every 6 hours (you can change this), and again when a product page is opened after that time, so new reviews appear without any work from you. Limits to know: Google returns only a handful of reviews per request, so your full history builds up over time; Google does not provide photos that reviewers upload, only their profile picture; and it does not push updates, so "real time" means within the refresh time. In the same screen you can hide a review, pin it to chosen products, add a review by hand (with a photo) and edit the matching keywords.
- **Delivery speeds:** in Karachi customers choose Immediate (they are asked to call you), Same-day or Next-day. Other cities see TCS Overnight, 1 to 3 days. No extra fee is charged for a speed; the wording is editable under *Payments & delivery*.
- **Payments & delivery:** bank accounts; **delivery is free on every order** (one switch, on by default); a **flat 4% discount for advance bank transfer** (editable percentage, 0 turns it off); the Cash on Delivery charges (PKR 1,000, Dyson PKR 2,500, per-city overrides) that only apply if you switch free delivery off; the phone number for immediate delivery; same-day Karachi and express delivery wording; and the gift wrapping fee (PKR 1,500). The bank discount is taken from the product price only (after any discount code, never from gift wrapping).
- **Returns, refunds and warranty policy:** editable text. Saving a change creates a new policy version, which is then recorded on new orders and claims.

## 6. Things still to fill in

Business email address, site URL (for the sitemap and canonical links), Google Place ID and API key (the site links to your Google page, and shows review text once a key is added), photos for products that still show "Image coming soon", and your confirmed warranty details for any product that is not a Dyson. Until a value is entered the site says so honestly instead of inventing one.

## 7. Test

With the server running and Playwright installed (`npm i -D playwright`):

```
BASE=http://localhost:3000 ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='...' npm test
```

It plays through browsing, variant choice, cart, gift wrapping, a COD order, a bank-transfer order, discount codes, claims, admin review, the PlayStation controller listing, and checks the mobile, tablet and desktop layouts. Run it against a **fresh, empty data folder**, not your live one: it places test orders. Screenshots are written to `test-shots/`.

## 8. Security notes

Passwords are hashed with scrypt. The admin cookie is HttpOnly and SameSite=Strict. Prices are always calculated on the server, never taken from the browser. Order, claim and login attempts are rate limited. Uploaded files are checked by content (PNG, JPEG, WebP, GIF for photos; JPEG, PNG, WebP for claim evidence). Pages send a strict Content-Security-Policy. No secret keys are ever sent to the browser.

## 9. Google reviews: what is live and what is not

- **How it works now:** the server asks Google Places API (New) for your listing, checks that it really is Xtech Pakistan, 7A North Avenue, DHA Phase 1, Karachi, and only then stores the reviews it returns. Your Place ID is `ChIJHSvrDxo9sz4RnKj1gtmcvWM`. It is already filled in, and it decodes to the same Google listing id (`0x3eb33d1a0feb2b1d:0x63bd9cd982f5a89c`) as the Google link you gave us.
- **To switch it on:** create a Google Cloud API key, enable "Places API (New)" for that project with billing on, restrict the key to that API and to your server's address, and set it on the host as `GOOGLE_PLACES_API_KEY`. Never paste it into the site, a file or a chat. Then open Admin > Google reviews > Sync reviews now. The status panel shows the exact reason if Google refuses.
- **Limits you should know:** Places API returns at most 5 reviews per request and no full history, and it cannot send a notification when a new review arrives. The site therefore re-checks about every 6 hours (and when a product page is opened after that), and shows "Google shares a selection of recent reviews, not every review". Reviewer photo uploads are not provided by Google.
- **Matching:** Admin > Google reviews lets you edit the keywords per product. A weak word such as Peak, Life or MG only counts when the review also says WHOOP. A review that names only a brand shows on that brand's products. A review about service or delivery shows under "What customers say about XTECH", never as a product review. You can also pin or hide a review.
- **Upgrade path:** once the Business Profile is verified and Google approves Business Profile API access, `server/reviews.js` has a `PROVIDERS['business-profile']` slot (select with `GOOGLE_REVIEWS_PROVIDER=business-profile`). It is deliberately not implemented yet. That API can return every review and can notify you through Google Cloud Pub/Sub.
- **Credentials:** the key is read only from the environment on the server and is never sent to a visitor's browser.
