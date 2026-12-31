import crypto from "node:crypto";
import express from "express";
import { neon } from "@neondatabase/serverless";
import { flipkartConfigured, getFlipkartAccessToken, clearFlipkartTokenCache } from "./flipkart.js";

const app = express();
const port = Number(process.env.PORT || 10000);
const allowedOrigin = process.env.ALLOWED_ORIGIN || "https://gauravpatil35652-afk.github.io";
const allowedStatuses = new Set(["Pending", "Confirmed", "Processing", "Dispatched", "Delivered", "Cancelled"]);
const clean = (value, max = 1000) => String(value ?? "").trim().slice(0, max);

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && origin !== allowedOrigin) return res.status(403).json({ error: "Origin not allowed" });
  if (origin) res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

function database() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  return neon(process.env.DATABASE_URL);
}
// Creates the orders table on first use, so no manual SQL step is needed.
let schemaReady;
function ensureSchema() {
  schemaReady ??= database()`
    create table if not exists public.orders (
      id uuid primary key default gen_random_uuid(),
      order_number text not null unique,
      customer_name varchar(100) not null,
      customer_mobile varchar(20) not null,
      delivery_address text not null,
      print_text text not null default '',
      items jsonb not null check (jsonb_typeof(items) = 'array'),
      status text not null default 'Pending'
        check (status in ('Pending','Confirmed','Processing','Dispatched','Delivered','Cancelled')),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )
  `.then(() => database()`alter table public.orders add column if not exists cost jsonb`)
    .then(() => database()`
      create table if not exists public.customers (
        mobile text primary key check (mobile ~ '^[0-9]{10,15}$'),
        name varchar(100) not null default '',
        shop varchar(100) not null default '',
        business varchar(40) not null default '',
        town varchar(100) not null default '',
        note text not null default '',
        no_messages boolean not null default false,
        reminded_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `)
    .catch(error => { schemaReady = undefined; throw error; });
  return schemaReady;
}
function validItems(items) {
  return Array.isArray(items) && items.length > 0 && items.length <= 50 &&
    items.every(item => item && clean(item.product_id, 60) && clean(item.product_name, 100) &&
      clean(item.colour, 40) && clean(item.size, 40) &&
      Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0 && Number(item.quantity) <= 1000000);
}
const digest = value => crypto.createHash("sha256").update(value).digest();
function isAdmin(req) {
  const token = process.env.ADMIN_API_TOKEN;
  return Boolean(token) && crypto.timingSafeEqual(digest(req.get("authorization") || ""), digest(`Bearer ${token}`));
}
// Simple in-memory limits per visitor, with a total cap because the visitor address can be faked.
const windowMs = 10 * 60 * 1000;
const hits = new Map();
function overLimit(name, req, each, total) {
  const now = Date.now();
  if (hits.size > 5000) for (const [key, hit] of hits) if (hit.until < now) hits.delete(key);
  const visitor = req.get("cf-connecting-ip") || (req.get("x-forwarded-for") || "").split(",")[0].trim() || req.ip;
  return [[`${name}|${visitor}`, each], [`${name}|*`, total]].map(([key, max]) => {
    let hit = hits.get(key);
    if (!hit || hit.until < now) hits.set(key, hit = { count: 0, until: now + windowMs });
    return ++hit.count > max;
  }).includes(true);
}
const limit = (name, each, total) => (req, res, next) => {
  if (!isAdmin(req) && overLimit(name, req, each, total)) {
    return res.status(429).json({ error: "Too many requests. Please try again in 10 minutes." });
  }
  next();
};
// The right token always works; only wrong attempts are counted.
function requireAdmin(req, res, next) {
  if (isAdmin(req)) return next();
  if (overLimit("login", req, 10, 200)) return res.status(429).json({ error: "Too many wrong attempts. Please try again in 10 minutes." });
  res.status(401).json({ error: "Unauthorised" });
}

app.get("/api/health", async (_req, res) => {
  try {
    await ensureSchema();
    const rows = await database()`select 1 as ok`;
    res.json({ ok: rows[0]?.ok === 1, service: "jsbp-order-api", runtime: "node" });
  } catch (error) {
    console.error("Health check failed:", error.message);
    res.status(503).json({ ok: false, error: "Database is not connected or configured." });
  }
});

app.post("/api/orders", limit("order", 10, 100), async (req, res) => {
  try {
    const body = req.body || {};
    const name = clean(body.customer_name, 100);
    const mobile = clean(body.customer_mobile, 20);
    const address = clean(body.delivery_address, 1000);
    const printText = clean(body.print_text, 1000);
    const digits = mobile.replace(/\D/g, "");
    if (name.length < 2 || !/^\+?[0-9 ()-]{10,18}$/.test(mobile) ||
        digits.length < 10 || digits.length > 15 || address.length < 5 || !validItems(body.items)) {
      return res.status(400).json({ error: "Please check name, mobile, address and bag details." });
    }
    await ensureSchema();
    const sent = clean(body.order_number, 30);
    const orderNumber = /^JSBP-[A-Z0-9]{8,20}$/.test(sent) ? sent
      : "JSBP-" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const rows = await database()`
      insert into orders (order_number, customer_name, customer_mobile, delivery_address, print_text, items, status)
      values (${orderNumber}, ${name}, ${mobile}, ${address}, ${printText}, ${JSON.stringify(body.items)}::jsonb, 'Pending')
      on conflict (order_number) do nothing
      returning order_number, status, created_at
    `;
    if (!rows.length) {
      // A retry of an order that is already saved.
      const saved = await database()`
        select order_number, status, created_at from orders
        where order_number = ${orderNumber} and customer_mobile = ${mobile}
      `;
      if (!saved.length) return res.status(409).json({ error: "Order number already used." });
      return res.status(200).json({ ok: true, order: saved[0] });
    }
    res.status(201).json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("Order creation failed:", error.message);
    res.status(500).json({ error: "The order could not be saved. Please try again." });
  }
});

// Order tracking for customers. Both the order number and the mobile number must match.
app.post("/api/orders/track", limit("track", 20, 400), async (req, res) => {
  try {
    const orderNumber = clean(req.body?.order_number, 30).toUpperCase();
    const digits = clean(req.body?.customer_mobile, 20).replace(/\D/g, "");
    if (!/^JSBP-[A-Z0-9]{8,20}$/.test(orderNumber) || digits.length < 10) {
      return res.status(400).json({ error: "Please check the order number and mobile number." });
    }
    await ensureSchema();
    const rows = await database()`
      select order_number, status, items, created_at from orders
      where order_number = ${orderNumber}
        and right(regexp_replace(customer_mobile, '[^0-9]', '', 'g'), 10) = ${digits.slice(-10)}
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    const { items, ...order } = rows[0];
    res.json({ order: { ...order, items: items.map(i => ({
      product_name: i.product_name, colour: i.colour, size: i.size, quantity: i.quantity })) } });
  } catch (error) {
    console.error("Order tracking failed:", error.message);
    res.status(500).json({ error: "Order status could not be loaded." });
  }
});

// Flipkart credentials are read only from Render environment variables.
// Never return the Application Secret or access token to the browser.
app.get("/api/admin/flipkart/status", requireAdmin, (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    configured: flipkartConfigured(),
    authenticated: false,
    message: flipkartConfigured()
      ? "Credentials are configured. Run the connection test."
      : "Add FLIPKART_APP_ID and FLIPKART_APP_SECRET in Render Environment."
  });
});

app.post("/api/admin/flipkart/test", requireAdmin, async (_req, res) => {
  try {
    clearFlipkartTokenCache();
    await getFlipkartAccessToken();
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, authenticated: true, message: "Flipkart Seller API authentication successful." });
  } catch (error) {
    const status = error.code === "FLIPKART_NOT_CONFIGURED" ? 400 : 502;
    res.status(status).json({
      ok: false,
      authenticated: false,
      error: error.message || "Flipkart connection failed."
    });
  }
});

app.get("/api/admin/orders", requireAdmin, async (_req, res) => {
  try {
    await ensureSchema();
    const rows = await database()`
      select id, order_number, customer_name, customer_mobile, delivery_address,
             print_text, items, status, cost, created_at
      from orders order by created_at desc limit 2000
    `;
    res.json({ orders: rows });
  } catch (error) {
    console.error("Order list failed:", error.message);
    res.status(500).json({ error: "Orders could not be loaded." });
  }
});

app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    const status = req.body?.status;
    if (!allowedStatuses.has(status)) return res.status(400).json({ error: "Invalid order status." });
    const rows = await database()`
      update orders set status = ${status}, updated_at = now()
      where id = ${req.params.id}
      returning id, order_number, status
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    res.json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("Order update failed:", error.message);
    res.status(500).json({ error: "Order status could not be updated." });
  }
});

// Private order cost: rates, charges and payments. Never returned by the public tracking route.
app.patch("/api/admin/orders/:id/cost", requireAdmin, async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    const body = req.body || {};
    const amount = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1e8;
    const fields = ["other", "discount", "advance", "expense"];
    if (!Array.isArray(body.rates) || !body.rates.every(amount) || !fields.every(f => amount(body[f]))) {
      return res.status(400).json({ error: "Please enter valid amounts." });
    }
    const cost = { rates: body.rates, ...Object.fromEntries(fields.map(f => [f, body[f]])) };
    await ensureSchema();
    const rows = await database()`
      update orders set cost = ${JSON.stringify(cost)}::jsonb, updated_at = now()
      where id = ${req.params.id} and jsonb_array_length(items) = ${body.rates.length}
      returning id, cost
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    res.json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("Order cost update failed:", error.message);
    res.status(500).json({ error: "Order cost could not be saved." });
  }
});

// Private customer list. Orders are the source for order history; this table keeps what the owner adds.
const mobileKey = value => {
  const digits = String(value ?? "").replace(/\D/g, "").replace(/^0+/, "");
  const key = digits.length === 10 ? "91" + digits : digits;
  return key.length >= 11 && key.length <= 15 ? key : "";
};
app.get("/api/admin/customers", requireAdmin, async (_req, res) => {
  try {
    await ensureSchema();
    const rows = await database()`
      select mobile, name, shop, business, town, note, no_messages, reminded_at, created_at
      from customers order by created_at desc limit 5000
    `;
    res.json({ customers: rows });
  } catch (error) {
    console.error("Customer list failed:", error.message);
    res.status(500).json({ error: "Customers could not be loaded." });
  }
});

app.post("/api/admin/customers", requireAdmin, async (req, res) => {
  try {
    const b = req.body || {}, mobile = mobileKey(b.mobile);
    const name = clean(b.name, 100), shop = clean(b.shop, 100), business = clean(b.business, 40);
    const town = clean(b.town, 100), note = clean(b.note, 1000), quiet = b.no_messages === true;
    if (!mobile || !(name || shop)) return res.status(400).json({ error: "Please enter a name or shop name and a correct mobile number." });
    await ensureSchema();
    // A new customer must never overwrite the details of one who is already saved.
    const rows = b.create === true
      ? await database()`
          insert into customers (mobile, name, shop, business, town, note, no_messages)
          values (${mobile}, ${name}, ${shop}, ${business}, ${town}, ${note}, ${quiet})
          on conflict (mobile) do nothing
          returning mobile, name, shop, business, town, note, no_messages, reminded_at, created_at`
      : await database()`
          insert into customers (mobile, name, shop, business, town, note, no_messages)
          values (${mobile}, ${name}, ${shop}, ${business}, ${town}, ${note}, ${quiet})
          on conflict (mobile) do update set name = excluded.name, shop = excluded.shop, business = excluded.business,
            town = excluded.town, note = excluded.note, no_messages = excluded.no_messages, updated_at = now()
          returning mobile, name, shop, business, town, note, no_messages, reminded_at, created_at`;
    if (!rows.length) return res.status(409).json({ error: "This mobile number is already in your list." });
    res.json({ ok: true, customer: rows[0] });
  } catch (error) {
    console.error("Customer save failed:", error.message);
    res.status(500).json({ error: "Customer could not be saved." });
  }
});

// Remembers the day a reminder was opened, so nobody is messaged too often.
app.post("/api/admin/customers/reminded", requireAdmin, async (req, res) => {
  try {
    const mobile = mobileKey(req.body?.mobile), name = clean(req.body?.name, 100);
    if (!mobile) return res.status(400).json({ error: "Invalid mobile number." });
    await ensureSchema();
    const rows = await database()`
      insert into customers (mobile, name, reminded_at) values (${mobile}, ${name}, now())
      on conflict (mobile) do update set reminded_at = now()
      returning mobile, name, shop, business, town, note, no_messages, reminded_at, created_at`;
    res.json({ ok: true, customer: rows[0] });
  } catch (error) {
    console.error("Customer reminder failed:", error.message);
    res.status(500).json({ error: "Reminder date could not be saved." });
  }
});

app.post("/api/admin/customers/remove", requireAdmin, async (req, res) => {
  try {
    const mobile = mobileKey(req.body?.mobile);
    if (!mobile) return res.status(400).json({ error: "Invalid mobile number." });
    await ensureSchema();
    const rows = await database()`delete from customers where mobile = ${mobile} returning mobile`;
    if (!rows.length) return res.status(404).json({ error: "Customer not found." });
    res.json({ ok: true });
  } catch (error) {
    console.error("Customer removal failed:", error.message);
    res.status(500).json({ error: "Customer could not be removed." });
  }
});

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && "body" in error) return res.status(400).json({ error: "Invalid JSON body." });
  console.error("Unhandled API error:", error.message);
  res.status(500).json({ error: "Unexpected server error." });
});

app.listen(port, "0.0.0.0", () => console.log(`Jay Shankar Bag Printing API listening on ${port}`));
