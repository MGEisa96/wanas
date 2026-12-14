# ونس · Wanas (ecommerce)

Handmade ecommerce storefront + product/order dashboard for **ونس**.

Arabic-first (RTL) with English toggle. Cart and checkout run on-site. Payment methods: **COD**, **InstaPay**, or **WhatsApp confirmation** (no card gateway).

**Hotline:** [01061381439](tel:+201061381439) · [WhatsApp](https://wa.me/201061381439)

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16, React 19, TypeScript, Tailwind 4 |
| Data | Supabase Postgres (`products`, `categories`, `orders`, `store_settings`) |
| Auth | Supabase Auth (dashboard staff) |
| Media | Cloudinary primary; Supabase Storage bucket `wanas` as fallback |
| Hosting | Vercel |

## Run

```bash
cd wanas
npm install
cp .env.local.example .env.local   # add Supabase + Cloudinary
# Apply SQL: supabase/migrations/20260314190000_wanas_initial_schema.sql
# (dashboard SQL editor or: supabase db push)
npm run seed:supabase             # optional catalog seed
npm run dev
```

- Store: http://localhost:3000  
- Shop: http://localhost:3000/shop  
- Dashboard: http://localhost:3000/dashboard  

Without Supabase env, the storefront falls back to **seed products** in `lib/seed.ts`.

## Storefront routes

| Route | Purpose |
| --- | --- |
| `/` | Home + featured products |
| `/shop` | Catalog filters |
| `/product/[slug]` | Product detail |
| `/cart` | Cart |
| `/checkout` | Customer + payment method |
| `/order/[id]` | Thank-you |

## Dashboard

Login → Overview, Orders, Products, Categories, Store settings, Users, Logs (owner), Errors.

Create the owner in Supabase Auth, then insert an `admins` row for that `uid` (owner email is `mge3696@gmail.com`).

Import a Firestore JSON dump (if migrating data):

```bash
node --env-file=.env.local scripts/import-catalog.mjs path/to/export.json
```

## Cursor skill

Cloudinary uploads: `.cursor/skills/cloudinary-uploads/SKILL.md`
