# Jay Shankar Bag Printing

Static storefront hosted on GitHub Pages:
https://jayshankarbags.github.io/

The files are edited here and published from `jayshankarbags/jayshankarbags.github.io`. Run `scripts/publish-site.sh PATH_TO_ITS_CLONE`, then commit and push there. This repository's own GitHub Pages address is the old one; it only sends visitors to the new address (`scripts/old-address.py`).

## Backend architecture

- Frontend: HTML, CSS and browser JavaScript (GitHub Pages)
- Backend: Node.js + Express (Render Web Service)
- Database: Neon PostgreSQL

## Deploy the backend on Render

1. In Render, choose **New + > Blueprint** and connect this GitHub repository.
2. Render detects `render.yaml` and creates the `jsbp-order-api` web service.
3. In the service environment settings, set `DATABASE_URL` to the Neon PostgreSQL connection string. Keep it private; never commit it or paste it into website JavaScript.
4. Render generates `ADMIN_API_TOKEN` from the blueprint. Keep it private; use it to sign in to `admin.html`.
5. Wait for the deploy and check `https://YOUR-RENDER-SERVICE.onrender.com/api/health`.

## Neon database setup

Run `neon-schema.sql` once in the Neon SQL Editor. Use the Neon connection string with SSL enabled as the Render `DATABASE_URL` environment variable.

## Connect the storefront

After Render creates the service, copy its public `onrender.com` URL into `backend-config.js` as `apiBase`. This public setting is only the API URL; never put database credentials or the admin token there.

The cart checkout sends orders to `POST /api/orders`, then each bag's logo and design picture to `POST /api/orders/files`. The admin page uses:
- `GET /api/admin/orders`
- `GET /api/admin/files/:id` (a customer's logo or design picture)
- `PATCH /api/admin/orders/:id`
- `POST` and `GET /api/admin/orders/:id/proof` (the final design; the customer answers through `POST /api/orders/proof/answer`)
- `PATCH /api/admin/orders/:id/cost` (private rates, charges and payments)

Admin requests require `Authorization: Bearer <ADMIN_API_TOKEN>`. Customer orders are stored with status `Pending`. The team is notified through WhatsApp after a successful save; after the owner confirms an order and saves its cost, the tracking page shows the advance with a UPI QR code. The owner checks the payment and marks it received; there is no payment gateway.

## Local development

```bash
npm install
DATABASE_URL="your-neon-connection-string" ADMIN_API_TOKEN="your-long-random-token" npm run dev
```

The API listens on the Render-provided `PORT`, or port 10000 locally.

### Quotation and order emails

A new order gets its quotation from the rates in **Products** and, for other bags and sizes, from **Order cost → Standard rates** in the admin page. Emails go through the shop's own Gmail with the script in `mail-script.txt`; the steps are on the Overview tab. The script's web address is kept in the database (`private_settings`). Never put it in this repository.
