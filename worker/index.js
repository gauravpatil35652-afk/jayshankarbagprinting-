import { neon } from "@neondatabase/serverless";

const allowedStatuses = new Set(["Pending", "Confirmed", "Processing", "Dispatched", "Delivered", "Cancelled"]);
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const clean = (v, max = 1000) => String(v ?? "").trim().slice(0, max);
const corsHeaders = origin => ({
  "access-control-allow-origin": origin,
  "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
  "access-control-allow-headers": "Content-Type,Authorization",
  "vary": "Origin"
});

function validItems(items) {
  return Array.isArray(items) && items.length > 0 && items.length <= 50 &&
    items.every(i => i && clean(i.product_id, 60) && clean(i.product_name, 100) &&
      clean(i.colour, 40) && clean(i.size, 40) &&
      Number.isInteger(Number(i.quantity)) && Number(i.quantity) > 0 && Number(i.quantity) <= 1000000);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://gauravpatil35652-afk.github.io";
    if (origin && origin !== allowedOrigin) return json({ error: "Origin not allowed" }, 403);
    const cors = corsHeaders(allowedOrigin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!env.DATABASE_URL) return json({ error: "Order service is not configured yet." }, 503, cors);

    const url = new URL(request.url);
    const sql = neon(env.DATABASE_URL);

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        const rows = await sql`select 1 as ok`;
        return json({ ok: rows[0]?.ok === 1, service: "jsbp-order-api" }, 200, cors);
      }

      if (url.pathname === "/api/orders" && request.method === "POST") {
        const body = await request.json();
        const name = clean(body.customer_name, 100);
        const mobile = clean(body.customer_mobile, 20);
        const address = clean(body.delivery_address, 1000);
        const printText = clean(body.print_text, 1000);
        if (name.length < 2 || !/^\+?[0-9 ()-]{10,18}$/.test(mobile) ||
            mobile.replace(/\D/g, "").length < 10 || mobile.replace(/\D/g, "").length > 15 ||
            address.length < 5 || !validItems(body.items)) {
          return json({ error: "Please check name, mobile, address and bag details." }, 400, cors);
        }
        const orderNumber = "JSBP-" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
        const rows = await sql`
          insert into orders (order_number, customer_name, customer_mobile, delivery_address, print_text, items, status)
          values (${orderNumber}, ${name}, ${mobile}, ${address}, ${printText}, ${JSON.stringify(body.items)}::jsonb, 'Pending')
          returning order_number, status, created_at
        `;
        return json({ ok: true, order: rows[0] }, 201, cors);
      }

      if (url.pathname === "/api/admin/orders" && request.method === "GET") {
        if (!env.ADMIN_API_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.ADMIN_API_TOKEN}`) {
          return json({ error: "Unauthorised" }, 401, cors);
        }
        const rows = await sql`select id, order_number, customer_name, customer_mobile, delivery_address, print_text, items, status, created_at from orders order by created_at desc limit 200`;
        return json({ orders: rows }, 200, cors);
      }

      const statusMatch = url.pathname.match(/^\/api\/admin\/orders\/([0-9a-f-]+)$/i);
      if (statusMatch && request.method === "PATCH") {
        if (!env.ADMIN_API_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.ADMIN_API_TOKEN}`) {
          return json({ error: "Unauthorised" }, 401, cors);
        }
        const body = await request.json();
        if (!allowedStatuses.has(body.status)) return json({ error: "Invalid order status." }, 400, cors);
        const rows = await sql`update orders set status = ${body.status}, updated_at = now() where id = ${statusMatch[1]} returning id, order_number, status`;
        if (!rows.length) return json({ error: "Order not found." }, 404, cors);
        return json({ ok: true, order: rows[0] }, 200, cors);
      }

      return json({ error: "Not found" }, 404, cors);
    } catch (error) {
      console.error("Order API error", error);
      return json({ error: "The request could not be completed. Please try again." }, 500, cors);
    }
  }
};
