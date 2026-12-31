# Jay Shankar Bag Printing

Static storefront hosted on GitHub Pages:
https://gauravpatil35652-afk.github.io/jayshankarbagprinting-/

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

### Order emails (optional)

Set `RESEND_API_KEY` (a sending-only key from resend.com) and `ORDER_EMAIL` in the Render environment settings. Without an own domain, `ORDER_EMAIL` must be the email of the Resend account. Then press **Send a test email** on the Overview tab of the admin page.

## Neon database setup

Run `neon-schema.sql` once in the Neon SQL Editor. Use the Neon connection string with SSL enabled as the Render `DATABASE_URL` environment variable.

## Connect the storefront

After Render creates the service, copy its public `onrender.com` URL into `backend-config.js` as `apiBase`. This public setting is only the API URL; never put database credentials or the admin token there.

The cart checkout sends orders to `POST /api/orders`, then each bag's logo and design picture to `POST /api/orders/files`. The admin page uses:
- `GET /api/admin/orders`
- `GET /api/admin/files/:id` (a customer's logo or design picture)
- `PATCH /api/admin/orders/:id`
- `PATCH /api/admin/orders/:id/cost` (private rates, charges and payments)

Admin requests require `Authorization: Bearer <ADMIN_API_TOKEN>`. Customer orders are stored with status `Pending`. The team is notified through WhatsApp after a successful save; after the owner confirms an order and saves its cost, the tracking page shows the advance with a UPI QR code. The owner checks the payment and marks it received; there is no payment gateway.

## Local development

```bash
npm install
DATABASE_URL="your-neon-connection-string" ADMIN_API_TOKEN="your-long-random-token" npm run dev
```

The API listens on the Render-provided `PORT`, or port 10000 locally.
