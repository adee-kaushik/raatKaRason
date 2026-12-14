# Raat Ka Rason
Mobile-first midnight snack store for hostel students. JavaScript, React, Next.js APIs, Tailwind CSS and Neon PostgreSQL. The hosted Sites runtime uses Vinext and Cloudflare Workers; product images use private Neon Object Storage through a server-side S3 adapter. The same application also builds natively for Vercel with `pnpm build:vercel`.

## Customer experience
- Guest browsing and checkout; no customer accounts.
- Search, categories, sorting, photos, prices, MRP, descriptions and exact remaining stock.
- Stock refreshes every 10 seconds while the page is visible and when the tab returns to focus.
- Persistent device-local bag. Server checks current prices, fees and stock at order placement.
- Prepaid (UPI QR on WhatsApp), supported-hostel selector, room number and delivery notes.
- Order confirmation and live status, available under My orders on the same device.

## Admin
Email/password login with bcrypt hashing, HttpOnly session cookies, database-backed sessions and throttling. No public registration. All admin API operations check the session server-side and all writes verify Origin.

The mobile-first dashboard supports:
- Product creation/editing, image uploads, category, description, price/MRP, sorting, stock and visibility.
- Restocking, low-stock overview and reversible product hiding.
- Orders, customer contact/delivery details, fulfilment states, cancellation with automatic restocking, and delivered revenue.
- Store open/closed switch, displayed hours, supported hostels, delivery fee and minimum order.
- Homepage copy, announcement, branding, category list, footer and support phone.

### Overview reporting and appearance
The overview shows orders placed today, all active orders, and separate delivered-today and cancelled-today counts. Delivered revenue has independent Per day, Weekly, Monthly and Total filters. Reports use India calendar time (`Asia/Kolkata`): midnight to midnight, Monday–Sunday weeks and calendar months. Revenue and completed/cancelled counts use the terminal status timestamp (`updated_at`), so an order placed before midnight and delivered after midnight earns revenue on the delivery day. Revenue includes the order total and delivery fee, excludes cancellations, and is aggregated across the entire database, regardless of order pagination. No database migration is required.

The storefront, checkout, sign-in and manager share a yellow-and-green palette. The sun/moon button switches light and dark appearance; the first visit follows the device preference, and an explicit choice is saved on that browser. Interaction and panel animations respect reduced-motion preferences.

## Live infrastructure
Neon project: `wild-unit-54915958` in Singapore. Production branch: `br-aged-waterfall-azczqkah`; isolated checkout test branch: `br-restless-math-az9xnsg4`. Database: `raatkarason`. Product-image bucket: `product-images`. All credentials stay in hosting secrets.

## Neon setup
1. Create a dedicated Neon project and a temporary development branch. Select a region near your users.
2. Set `DATABASE_URL_UNPOOLED` to the direct connection for the development branch and run `pnpm db:setup`.
3. Run `pnpm test` to verify transaction and API rules locally; test a complete order on the development branch before production.
4. Apply the schema to the production branch. Configure pooled `DATABASE_URL`, `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` as hosting secrets. Never commit credentials.
5. Use a bcrypt hash at cost 12 for the chosen password; do not put the plaintext password in an environment file.
6. Add real products, photos, quantities and supported hostels in admin, then enable “Accept new orders”. No sample products are seeded into the real database.

`db/store-schema.sql` is idempotent. SQL functions atomically create orders, validate prices, lock stock rows, enforce per-phone order limits and restore cancelled stock exactly once. Idempotency keys prevent duplicate orders from request retries. Inventory writes use row versions to prevent an admin edit overwriting a concurrent purchase.

## Important operating details
Opening hours are display text; availability is controlled by the admin switch. Orders are prepaid: the store owner sends their UPI QR code directly on WhatsApp after the customer places the order. Guest order tokens are private bearer references stored only on the shopper’s device; the public status endpoint omits customer names, phones and addresses.

Without a database connection, the site shows a clearly marked sample catalogue and blocks checkout and admin login. With a connection, it shows actual inventory only; database failures never silently become sample inventory.

## Development
- `pnpm dev`
- `pnpm test`
- `pnpm build`

The application uses `.jsx` and `.js`. Supplied hosting/build infrastructure retains its original TypeScript files. Do not remove the Sites build integration when deploying to this host.

## Vercel
Import the connected GitHub repository. The tracked `vercel.json` selects Next.js, the production build command and Singapore region. Configure the variables listed in `.env.example` as server-only production secrets. `DATABASE_URL_UNPOOLED` is needed only when applying the schema, not for runtime.

### Read-only dashboard accounts
Additional accounts are stored in the private `admin_accounts` table with bcrypt password hashes, never in source. Apply `db/migrations/001-read-only-admin.sql` to an existing database before deploying this update (`db:setup` includes it for new installations). Only the environment-configured primary admin has write access. Read-only accounts can inspect every dashboard tab; inventory, order, settings and media writes return 403. Disabling an account or updating its hash and `credentials_updated_at` invalidates its existing sessions.
