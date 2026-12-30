# Jay Shankar Bag Printing

Static website for non-woven bag printing: Home, Products, Printing, About, Contact.

## Website hosting

GitHub Pages serves the public storefront:
https://gauravpatil35652-afk.github.io/jayshankarbagprinting-/

## Neon + Cloudflare order API (setup scaffold)

The repository now includes a Cloudflare Worker API and a Neon PostgreSQL schema. This is a backend scaffold; it is **not live/connected until the owner creates the Neon and Cloudflare resources, adds secrets, and deploys the Worker**.

### 1. Create the Neon database

1. Create a Neon project at https://neon.com/.
2. Open SQL Editor and run `neon-schema.sql`.
3. Copy the database connection string from Neon > Connect. Keep it private.

### 2. Create the Cloudflare Worker

1. Create a Cloudflare account at https://dash.cloudflare.com/sign-up.
2. Install Node.js on a computer, clone this repository, then run `npm install`.
3. In the project directory, add the Neon connection string as a Worker secret:
   `npx wrangler secret put DATABASE_URL`
4. Create a long random admin token and add it as a Worker secret:
   `npx wrangler secret put ADMIN_API_TOKEN`
5. Deploy with `npx wrangler deploy`. Wrangler will show the Worker URL.

Never put DATABASE_URL or ADMIN_API_TOKEN in website JavaScript, GitHub files, or chat messages.

### 3. API endpoints in this scaffold

- `GET /api/health` — backend health check.
- `POST /api/orders` — validated customer order submission.
- `GET /api/admin/orders` — list recent orders; requires `Authorization: Bearer <ADMIN_API_TOKEN>`.
- `PATCH /api/admin/orders/:id` — update status; requires the same admin token.

### Important current status

The Worker and SQL schema are committed as a starting point, but the existing storefront checkout and admin page still use the previous Supabase/local fallback. They must be switched to the deployed Worker URL and the admin-token login flow before real orders are accepted online. No live database or Worker has been provisioned or deployed yet. Online payment is not included; orders are cash/on-confirmation via WhatsApp.
