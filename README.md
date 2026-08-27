# Biohana Affiliate Admin (Next.js + Supabase)

Admin panel for referral URL issuance and sales tracking on **biohana2025.com**.

## Features (MVP)

- Admin-only login
- Dashboard (month sales, orders, agencies, URLs, 6-month chart)
- Referral URL management (issue / copy / edit / suspend / resume / details)
- Auto `BH0001` codes or custom codes
- Sales list with filters + **CSV export**
- Agency detail page
- `?ref=` cookie capture (30 days) via middleware + `public/referral.js`
- Sales webhook stub: `POST /api/sales/webhook`
- BASE OAuth connect + order sync: `/admin/base`

## Setup (Day 1)

### 1. Supabase

1. Create a Supabase project
2. Run SQL in `supabase/schema.sql`
3. Authentication → create an admin user (email/password)
4. Insert into `admin_users`:

```sql
insert into public.admin_users (email, user_id)
values (
  'admin@example.com',
  (select id from auth.users where email = 'admin@example.com')
);
```

### 2. Env

```bash
cd web
cp .env.example .env.local
```

Fill:

- `NEXT_PUBLIC_SITE_URL=https://biohana2025.com`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SALES_WEBHOOK_SECRET`
- `BASE_CLIENT_ID` / `BASE_CLIENT_SECRET` (from developers.thebase.in)
- `BASE_REDIRECT_URI` (must match app Callback URL exactly)
- `BASE_PRODUCT_URL` (LP Buy button target; shop or product page)

Also run `supabase/schema_base.sql` (token storage).

### 3. Run locally

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000/admin/login

### 4. LP referral script

On the existing static LP (`index.html`), before `</body>`:

```html
<script src="/referral.js" defer></script>
```

And set purchase CTA hrefs (or keep empty until EC URL is known). Links with `data-purchase="true"` or inside `.cta` will get `?ref=` appended from the cookie.

### 5. BASE order sync

1. Create / open the app on [BASE Developers](https://developers.thebase.in/)
2. Callback URL = `BASE_REDIRECT_URI` (prod: `https://biohana2025.com/api/base/callback`)
3. Run `supabase/schema_base.sql`
4. Admin → **BASE** → **Connect BASE shop** (shop owner approves)
5. **Sync orders** pulls last 90 days into `sales` when a referral code is present on the order (remark / note / `ref=`)

LP Buy buttons point at `BASE_PRODUCT_URL` / shop URL; `referral.js` appends `?ref=`.

**Attribution (no coupon):** Buy uses `/api/go/BH####` → BASE with `ref` + UTM. Sync reads order fields; optional per-agency `base_item_url` for duplicate BASE listings.

### 6. Sales webhook (optional fallback)

```http
POST https://biohana2025.com/api/sales/webhook
x-webhook-secret: <SALES_WEBHOOK_SECRET>
Content-Type: application/json

{
  "order_number": "ORD-1001",
  "referral_code": "BH0001",
  "product_name": "OPAL",
  "sale_amount": 5980,
  "order_status": "completed"
}
```

## Deploy (live on biohana2025.com)

Recommended: **Vercel** + custom domain `biohana2025.com`, or Node host with `npm run build && npm start`.

Keep existing static LP assets under `public/` (or reverse-proxy `/` to static and `/admin` + `/api` to Next).

## Out of scope (per client)

Agency login, payouts, multi-LP, click analytics, CVR/ads.
