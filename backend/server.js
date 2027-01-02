import crypto from "node:crypto";
import express from "express";
import { neon } from "@neondatabase/serverless";
import { flipkartConfigured, getFlipkartAccessToken, clearFlipkartTokenCache } from "./flipkart.js";
import { CHECKS, isPhotoId, photoType } from "./content.js";
import { DEFAULT_PRODUCTS, NO_STANDARD, checkStandard, standardCost, quoteFor } from "./quote.js";
import { isMailUrl, isEmail, sendMail, ownerMail, customerMail } from "./mail.js";
import { isPushAddress, pushPublicKey, addDevice, removeDevice, sendAlert } from "./push.js";

const app = express();
const port = Number(process.env.PORT || 10000);
const allowedOrigin = process.env.ALLOWED_ORIGIN || "https://gauravpatil35652-afk.github.io";
// The website's own address. The long one before it may still be open on someone's phone.
const SITE = "https://jayshankarbags.github.io/";
const allowedOrigins = new Set([allowedOrigin, new URL(SITE).origin]);
const allowedStatuses = new Set(["Pending", "Confirmed", "Processing", "Dispatched", "Delivered", "Cancelled"]);
const clean = (value, max = 1000) => String(value ?? "").trim().slice(0, max);

app.disable("x-powered-by");
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.has(origin)) return res.status(403).json({ error: "Origin not allowed" });
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
// Only the owner's website content and photos, and the pictures of an order, may be large. Those routes read the body
// themselves, after checking the token or the visitor's limit.
const smallBody = express.json({ limit: "100kb" });
app.use((req, res, next) => /^\/api\/(admin\/(content|photos|orders\/[^/]+\/proof)|orders\/files)(\/|$)/.test(req.path) ? next() : smallBody(req, res, next));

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
    .then(() => database()`alter table public.orders add column if not exists deliver_by date`)
    .then(() => database()`alter table public.orders add column if not exists reminded_at timestamptz`)
    .then(() => database()`alter table public.orders add column if not exists customer_email varchar(120) not null default ''`)
    .then(() => database()`alter table public.orders add column if not exists emailed_at timestamptz`)
    // private settings: "standard" = the owner's saved rates and costs, "mail" = the address of the Gmail script
    .then(() => database()`
      create table if not exists public.private_settings (
        key text primary key,
        data jsonb not null,
        updated_at timestamptz not null default now()
      )
    `)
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
    // what the owner changes on the website: one row each for products, colours, shop, slides, work, styles, faq and texts
    .then(() => database()`
      create table if not exists public.site_content (
        key text primary key,
        data jsonb not null,
        updated_at timestamptz not null default now()
      )
    `)
    .then(() => database()`
      create table if not exists public.photos (
        id uuid primary key default gen_random_uuid(),
        type text not null,
        data bytea not null,
        created_at timestamptz not null default now()
      )
    `)
    // the customer's logo and design picture. item_key is the "files" value of the bag in orders.items
    .then(() => database()`
      create table if not exists public.order_files (
        id uuid primary key default gen_random_uuid(),
        order_id uuid not null references public.orders (id) on delete cascade,
        item_key text not null,
        kind text not null check (kind in ('logo','design')),
        type text not null,
        size integer not null,
        data bytea not null,
        created_at timestamptz not null default now(),
        unique (order_id, item_key, kind)
      )
    `)
    // the final design the customer must approve before printing: one for each order. A new picture gets a new id.
    .then(() => database()`
      create table if not exists public.order_proofs (
        order_id uuid primary key references public.orders (id) on delete cascade,
        id uuid not null default gen_random_uuid(),
        type text not null,
        size integer not null,
        data bytea not null,
        state text not null default 'waiting' check (state in ('waiting','approved','change')),
        note text not null default '',
        created_at timestamptz not null default now(),
        answered_at timestamptz
      )
    `)
    // website visits: only daily totals, nothing about a person
    .then(() => database()`
      create table if not exists public.site_visits (
        day date not null,
        kind text not null check (kind in ('page','bag','from')),
        name text not null,
        count integer not null default 0,
        primary key (day, kind, name)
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
// The smallest order for each bag, size and colour, also in content.js. The owner can still type in a smaller order.
const MIN_BAGS = 500;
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

// everything a quotation needs: saved rates, bags, shop details and the mail address
async function quoteSettings() {
  const rows = await database()`
    select key, data from private_settings where key in ('standard','mail')
    union all select key, data from site_content where key in ('products','shop')`;
  const all = Object.fromEntries(rows.map(r => [r.key, r.data]));
  return { standard: { ...NO_STANDARD, ...all.standard }, products: all.products || DEFAULT_PRODUCTS, shop: all.shop || {}, mail: all.mail?.url || "" };
}
async function mailCustomer(order, { mail, shop, products }) {
  await sendMail(mail, { to: order.customer_email, ...customerMail({ number: order.order_number, ...order }, shop, products, `${SITE}track.html?order=${order.order_number}`) });
}
// Gmail allows 100 mails a day. A visitor can type any address, so each address gets at most 3 a day, and 50 together.
// The time is written before sending, so orders that come at the same moment also count.
async function mailNewOrder(order, settings) {
  const rows = await database()`
    update orders set emailed_at = now() where order_number = ${order.order_number}
      and (select count(*) from orders where emailed_at > now() - interval '1 day') < 50
      and (select count(*) from orders where emailed_at > now() - interval '1 day' and lower(customer_email) = lower(${order.customer_email})) < 3
    returning id`;
  if (!rows.length) return console.error("Quotation email skipped: daily limit.");
  try { await mailCustomer(order, settings); }
  catch (error) { await database()`update orders set emailed_at = null where id = ${rows[0].id}`; throw error; }
}

app.post("/api/orders", limit("order", 10, 100), async (req, res) => {
  try {
    const body = req.body || {};
    const name = clean(body.customer_name, 100);
    const mobile = clean(body.customer_mobile, 20);
    const address = clean(body.delivery_address, 1000);
    const printText = clean(body.print_text, 1000);
    const email = clean(body.customer_email, 200);
    if (email && !isEmail(email)) return res.status(400).json({ error: "Please check the email address." });
    const digits = mobile.replace(/\D/g, "");
    if (name.length < 2 || !/^\+?[0-9 ()-]{10,18}$/.test(mobile) ||
        digits.length < 10 || digits.length > 15 || address.length < 5 || !validItems(body.items)) {
      return res.status(400).json({ error: "Please check name, mobile, address and bag details." });
    }
    if (!isAdmin(req) && body.items.some(item => Number(item.quantity) < MIN_BAGS)) {
      return res.status(400).json({ error: `Minimum ${MIN_BAGS} bags for each size and colour.` });
    }
    await ensureSchema();
    const sent = clean(body.order_number, 30);
    const orderNumber = /^JSBP-[A-Z0-9]{8,20}$/.test(sent) ? sent
      : "JSBP-" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    // A problem with the rates must never stop an order. Then the owner sets the rate, as before.
    let settings = null, cost = null;
    try { settings = await quoteSettings(); cost = standardCost(body.items, settings.products, settings.standard, isAdmin(req)); }
    catch (error) { console.error("Automatic quotation failed:", error.message); }
    const rows = await database()`
      insert into orders (order_number, customer_name, customer_mobile, customer_email, delivery_address, print_text, items, cost, status)
      values (${orderNumber}, ${name}, ${mobile}, ${email}, ${address}, ${printText}, ${JSON.stringify(body.items)}::jsonb, ${cost && JSON.stringify(cost)}::jsonb, 'Pending')
      on conflict (order_number) do nothing
      returning order_number, status, created_at
    `;
    if (!rows.length) {
      // A retry of an order that is already saved.
      const saved = await database()`
        select order_number, status, created_at, items, cost from orders
        where order_number = ${orderNumber} and customer_mobile = ${mobile}
      `;
      if (!saved.length) return res.status(409).json({ error: "Order number already used." });
      const { items, cost, ...order } = saved[0];
      return res.status(200).json({ ok: true, order, quote: quoteFor(saved[0]) });
    }
    const quote = quoteFor({ status: "Pending", items: body.items, cost });
    res.status(201).json({ ok: true, order: rows[0], quote });
    // After the answer, so a slow alert never delays the customer. Orders the owner types in need no alert.
    if (!isAdmin(req)) sendAlert(database(), allowedOrigin).catch(error => console.error("Order alert failed:", error.message));
    if (!settings?.mail) return;
    if (!isAdmin(req)) sendMail(settings.mail, ownerMail({ number: orderNumber, name, mobile, email, address, printText, items: body.items, quote }, `${SITE}admin.html#pending`))
      .catch(error => console.error("Order email failed:", error.message));
    if (email) mailNewOrder({ order_number: orderNumber, customer_email: email, status: "Pending", items: body.items, cost }, settings)
      .catch(error => console.error("Quotation email failed:", error.message));
  } catch (error) {
    console.error("Order creation failed:", error.message);
    res.status(500).json({ error: "The order could not be saved. Please try again." });
  }
});

// The customer's logo and design picture, sent right after the order. Only for a new order, only for its own bags,
// and a saved picture is never replaced. The totals keep one visitor from filling the database.
const FILE_MAX = 3 * 1024 * 1024, ORDER_FILES_MAX = 20 * 1024 * 1024, ALL_FILES_MAX = 300 * 1024 * 1024;
app.post("/api/orders/files", limit("file", 60, 300), express.json({ limit: "4200kb" }), async (req, res) => {
  try {
    const b = req.body || {}, orderNumber = clean(b.order_number, 30), key = clean(b.item_key, 40), kind = clean(b.kind, 10);
    const digits = clean(b.customer_mobile, 20).replace(/\D/g, "");
    if (!/^JSBP-[A-Z0-9]{8,20}$/.test(orderNumber) || digits.length < 10 || !/^[0-9a-f]{32}$/.test(key) || !["logo", "design"].includes(kind)) {
      return res.status(400).json({ error: "This picture does not belong to an order." });
    }
    const bytes = Buffer.from(String(b.data ?? ""), "base64"), type = photoType(bytes);
    if (!type) return res.status(400).json({ error: "Please choose a JPG, PNG or WEBP picture." });
    if (bytes.length > FILE_MAX) return res.status(413).json({ error: "This picture is too large." });
    await ensureSchema();
    const orders = await database()`
      select id from orders
      where order_number = ${orderNumber} and right(regexp_replace(customer_mobile, '[^0-9]', '', 'g'), 10) = ${digits.slice(-10)}
        and created_at > now() - interval '1 day' and items @> ${JSON.stringify([{ files: key }])}::jsonb
    `;
    if (!orders.length) return res.status(404).json({ error: "Order not found." });
    const [used] = await database()`
      select coalesce(sum(size), 0)::float8 as all_files, coalesce(sum(size) filter (where order_id = ${orders[0].id}), 0)::float8 as this_order from order_files
    `;
    if (used.all_files + bytes.length > ALL_FILES_MAX || used.this_order + bytes.length > ORDER_FILES_MAX) {
      console.error("Order picture refused: the picture store is full.");
      return res.status(409).json({ error: "The picture store is full." });
    }
    await database()`
      insert into order_files (order_id, item_key, kind, type, size, data)
      values (${orders[0].id}, ${key}, ${kind}, ${type}, ${bytes.length}, decode(${bytes.toString("base64")}, 'base64'))
      on conflict (order_id, item_key, kind) do nothing
    `;
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error("Order picture failed:", error.message);
    res.status(500).json({ error: "The picture could not be saved." });
  }
});

app.get("/api/admin/files/:id", requireAdmin, async (req, res) => {
  try {
    if (!isPhotoId(req.params.id)) return res.status(404).json({ error: "Picture not found." });
    await ensureSchema();
    const rows = await database()`select type, encode(data, 'base64') as data from order_files where id = ${req.params.id}`;
    if (!rows.length) return res.status(404).json({ error: "Picture not found." });
    res.setHeader("Content-Type", rows[0].type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(Buffer.from(rows[0].data, "base64"));
  } catch (error) {
    console.error("Order picture load failed:", error.message);
    res.status(500).json({ error: "Picture could not be loaded." });
  }
});

// ---- design approval: the owner adds the final design, the customer approves it on the tracking page
const PROOF_OPEN = ["Pending", "Confirmed", "Processing"], ALL_PROOFS_MAX = 100 * 1024 * 1024;
async function sendProof(res, rows) {
  if (!rows.length) return res.status(404).json({ error: "Design not found." });
  res.setHeader("Content-Type", rows[0].type);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(Buffer.from(rows[0].data, "base64"));
}
app.post("/api/admin/orders/:id/proof", requireAdmin, express.json({ limit: "3mb" }), async (req, res) => {
  try {
    if (!isPhotoId(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    const bytes = Buffer.from(String(req.body?.data ?? ""), "base64"), type = photoType(bytes);
    if (!type) return res.status(400).json({ error: "Please choose a JPG, PNG or WEBP picture." });
    if (bytes.length > 2 * 1024 * 1024) return res.status(413).json({ error: "This picture is too large." });
    await ensureSchema();
    const orders = await database()`select status from orders where id = ${req.params.id}`;
    if (!orders.length) return res.status(404).json({ error: "Order not found." });
    if (!PROOF_OPEN.includes(orders[0].status)) return res.status(409).json({ error: "This order is already finished." });
    const [{ used }] = await database()`select coalesce(sum(size), 0)::float8 as used from order_proofs where order_id <> ${req.params.id}`;
    if (used + bytes.length > ALL_PROOFS_MAX) return res.status(409).json({ error: "The design store is full. Delete some old orders first." });
    await database()`
      insert into order_proofs (order_id, type, size, data)
      values (${req.params.id}, ${type}, ${bytes.length}, decode(${bytes.toString("base64")}, 'base64'))
      on conflict (order_id) do update set id = gen_random_uuid(), type = excluded.type, size = excluded.size, data = excluded.data,
        state = 'waiting', note = '', created_at = now(), answered_at = null
    `;
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error("Design save failed:", error.message);
    res.status(500).json({ error: "The design could not be saved." });
  }
});
app.get("/api/admin/orders/:id/proof", requireAdmin, async (req, res) => {
  try {
    if (!isPhotoId(req.params.id)) return res.status(404).json({ error: "Design not found." });
    await ensureSchema();
    await sendProof(res, await database()`select type, encode(data, 'base64') as data from order_proofs where order_id = ${req.params.id}`);
  } catch (error) {
    console.error("Design load failed:", error.message);
    res.status(500).json({ error: "The design could not be loaded." });
  }
});
// The customer's side: order number, mobile number and the id of the design must all match.
function proofAsk(req, res) {
  const number = clean(req.body?.order_number, 30).toUpperCase(), digits = clean(req.body?.customer_mobile, 20).replace(/\D/g, ""), id = clean(req.body?.id, 40);
  if (/^JSBP-[A-Z0-9]{8,20}$/.test(number) && digits.length >= 10 && isPhotoId(id)) return { number, mobile: digits.slice(-10), id };
  res.status(400).json({ error: "Please check the order number and mobile number." });
}
app.post("/api/orders/proof", limit("proof", 30, 600), async (req, res) => {
  try {
    const ask = proofAsk(req, res);
    if (!ask) return;
    await ensureSchema();
    await sendProof(res, await database()`
      select p.type, encode(p.data, 'base64') as data from order_proofs p join orders o on o.id = p.order_id
      where p.id = ${ask.id} and o.order_number = ${ask.number} and o.status <> 'Cancelled'
        and right(regexp_replace(o.customer_mobile, '[^0-9]', '', 'g'), 10) = ${ask.mobile}
    `);
  } catch (error) {
    console.error("Design load failed:", error.message);
    res.status(500).json({ error: "The design could not be loaded." });
  }
});
app.post("/api/orders/proof/answer", limit("answer", 20, 300), async (req, res) => {
  try {
    const ask = proofAsk(req, res);
    if (!ask) return;
    const state = req.body.approved === true ? "approved" : "change", note = state === "change" ? clean(req.body.note, 500) : "";
    if (state === "change" && note.length < 2) return res.status(400).json({ error: "Please write what to change." });
    await ensureSchema();
    // an approved design stays approved; only a new design from the owner starts again
    const rows = await database()`
      update order_proofs p set state = ${state}, note = ${note}, answered_at = now() from orders o
      where o.id = p.order_id and p.id = ${ask.id} and p.state <> 'approved' and o.order_number = ${ask.number}
        and o.status in ('Pending','Confirmed','Processing')
        and right(regexp_replace(o.customer_mobile, '[^0-9]', '', 'g'), 10) = ${ask.mobile}
      returning p.state
    `;
    if (!rows.length) return res.status(409).json({ error: "The design was changed or already approved. Please check the status again." });
    res.json({ ok: true, state: rows[0].state });
  } catch (error) {
    console.error("Design answer failed:", error.message);
    res.status(500).json({ error: "Your answer could not be saved. Please try again." });
  }
});

// What a customer still has to pay: the advance before the work, the balance once the bags are sent.
// Only for an order whose cost the owner has saved: before that, the rates come from the customer's own browser and cannot be trusted. The owner's expense is never sent.
function paymentFor({ status, items, cost }, shop) {
  const sent = ["Dispatched", "Delivered"].includes(status);
  if (!(sent || ["Confirmed", "Processing"].includes(status)) || !cost || !shop?.upi) return null;
  if (cost.rates.length !== items.length || !cost.rates.every(rate => rate > 0)) return null;
  const rupees = n => Math.round(n * 100) / 100, percent = shop.advance ?? 50;
  const total = rupees(items.reduce((sum, item, n) => sum + cost.rates[n] * Number(item.quantity), 0) + cost.other - cost.discount);
  const advance = sent ? total : Math.round(total * percent / 100);
  return total > 0 ? { kind: sent ? "balance" : "advance", upi: shop.upi, percent, total, advance, received: cost.advance, due: Math.max(0, rupees(advance - cost.advance)) } : null;
}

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
      select order_number, status, items, cost, created_at, (select data from site_content where key = 'shop') as shop,
             (select json_build_object('id', p.id, 'state', p.state, 'note', p.note) from order_proofs p where p.order_id = orders.id) as proof from orders
      where order_number = ${orderNumber}
        and right(regexp_replace(customer_mobile, '[^0-9]', '', 'g'), 10) = ${digits.slice(-10)}
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    const { items, cost, shop, proof, ...order } = rows[0];
    res.json({ order: { ...order, quote: quoteFor(rows[0]), proof: order.status === "Cancelled" ? null : proof, pay: paymentFor(rows[0], shop), items: items.map(i => ({
      product_name: i.product_name, colour: i.colour, size: i.size, quantity: i.quantity })) } });
  } catch (error) {
    console.error("Order tracking failed:", error.message);
    res.status(500).json({ error: "Order status could not be loaded." });
  }
});

// New order alerts on the owner's phone.
const alertRoute = work => async (req, res) => {
  try {
    const address = req.body?.address;
    if (req.method === "POST" && !isPushAddress(address)) return res.status(400).json({ error: "This device cannot get alerts." });
    res.json(await work(database(), address));
  } catch (error) {
    console.error("Alert setting failed:", error.message);
    res.status(500).json({ error: "Alerts could not be changed. Please try again." });
  }
};
app.get("/api/admin/alerts", requireAdmin, alertRoute(async sql => ({ key: await pushPublicKey(sql) })));
app.post("/api/admin/alerts", requireAdmin, alertRoute(async (sql, address) => { await addDevice(sql, address); return { ok: true }; }));
app.post("/api/admin/alerts/off", requireAdmin, alertRoute(async (sql, address) => { await removeDevice(sql, address); return { ok: true }; }));
app.post("/api/admin/alerts/test", requireAdmin, alertRoute(async (sql, address) => ({ sent: await sendAlert(sql, allowedOrigin, address) })));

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
             customer_email, emailed_at, print_text, items, status, cost, created_at, reminded_at, to_char(deliver_by, 'YYYY-MM-DD') as deliver_by,
             (select coalesce(json_agg(json_build_object('id', f.id, 'item_key', f.item_key, 'kind', f.kind, 'type', f.type) order by f.kind desc), '[]'::json)
              from order_files f where f.order_id = orders.id) as files,
             (select json_build_object('state', p.state, 'note', p.note, 'answered_at', p.answered_at) from order_proofs p where p.order_id = orders.id) as proof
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

// The day the owner promised the bags. Private: the public tracking route does not return it.
app.patch("/api/admin/orders/:id/deliver-by", requireAdmin, async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    const day = req.body?.deliver_by || null;
    if (day !== null && !(typeof day === "string" && /^20\d\d-\d\d-\d\d$/.test(day) && new Date(day + "T00:00:00Z").toJSON()?.startsWith(day))) {
      return res.status(400).json({ error: "Please choose a valid date." });
    }
    await ensureSchema();
    const rows = await database()`
      update orders set deliver_by = ${day}::date, updated_at = now()
      where id = ${req.params.id}
      returning id, to_char(deliver_by, 'YYYY-MM-DD') as deliver_by
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    res.json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("Delivery date failed:", error.message);
    res.status(500).json({ error: "Delivery date could not be saved." });
  }
});

// The owner corrects an order. Saved rates stay with their bags, so the cost never moves to a different bag.
app.patch("/api/admin/orders/:id/details", requireAdmin, async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    const b = req.body || {}, name = clean(b.customer_name, 100), mobile = clean(b.customer_mobile, 20);
    const address = clean(b.delivery_address, 1000), printText = clean(b.print_text, 1000), digits = mobile.replace(/\D/g, "");
    const rates = b.rates, email = clean(b.customer_email, 200);
    if (email && !isEmail(email)) return res.status(400).json({ error: "Please check the email address." });
    if (name.length < 2 || !/^\+?[0-9 ()-]{10,18}$/.test(mobile) || digits.length < 10 || digits.length > 15 || address.length < 5 || !validItems(b.items) ||
        !Array.isArray(rates) || rates.length !== b.items.length || !rates.every(r => typeof r === "number" && r >= 0 && r <= 1e8)) {
      return res.status(400).json({ error: "Please check name, mobile, address and bag details." });
    }
    await ensureSchema();
    const rows = await database()`
      update orders set customer_name = ${name}, customer_mobile = ${mobile}, emailed_at = case when lower(customer_email) = lower(${email}) then emailed_at end, customer_email = ${email}, delivery_address = ${address}, print_text = ${printText},
        items = ${JSON.stringify(b.items)}::jsonb,
        cost = case when cost is null then null else jsonb_set(cost, '{rates}', ${JSON.stringify(rates)}::jsonb) end,
        updated_at = now()
      where id = ${req.params.id}
      returning id, order_number
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    res.json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("Order edit failed:", error.message);
    res.status(500).json({ error: "Order could not be saved." });
  }
});

// The order number must be sent too, so a wrong ID can never delete another order.
app.post("/api/admin/orders/:id/remove", requireAdmin, async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    await ensureSchema();
    const rows = await database()`
      delete from orders where id = ${req.params.id} and order_number = ${clean(req.body?.order_number, 40)} returning order_number
    `;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    res.json({ ok: true });
  } catch (error) {
    console.error("Order removal failed:", error.message);
    res.status(500).json({ error: "Order could not be deleted." });
  }
});

// Private order cost: rates, charges and payments. The public tracking route returns only the total and the advance.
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

// Saved once by the owner and put on every new order. Orders that are already saved keep their own figures.
app.get("/api/admin/standard", requireAdmin, async (_req, res) => {
  try { await ensureSchema(); const { standard, mail } = await quoteSettings(); res.json({ standard, mail: Boolean(mail) }); }
  catch (error) { console.error("Standard rates failed:", error.message); res.status(500).json({ error: "The saved rates could not be loaded." }); }
});
const savePrivate = (key, data) => database()`
  insert into private_settings (key, data) values (${key}, ${JSON.stringify(data)}::jsonb)
  on conflict (key) do update set data = excluded.data, updated_at = now()`;
app.post("/api/admin/standard", requireAdmin, async (req, res) => {
  let standard;
  try { standard = checkStandard(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
  try { await ensureSchema(); await savePrivate("standard", standard); res.json({ standard }); }
  catch (error) { console.error("Standard rates not saved:", error.message); res.status(500).json({ error: "The rates could not be saved." }); }
});

// Email through the shop's own Gmail. The page learns only whether the address is saved, never the address itself.
app.post("/api/admin/mail", requireAdmin, async (req, res) => {
  const url = clean(req.body?.url, 400);
  if (url && !isMailUrl(url)) return res.status(400).json({ error: "Paste the Web app URL. It starts with https://script.google.com/macros/s/ and ends with /exec" });
  try {
    await ensureSchema();
    // a wrong address is not saved: a test email must go out first
    if (url) {
      try { await sendMail(url, { subject: "Test: order emails are working", text: "ऑर्डरचे मेल सुरू झाले आहेत. / Order emails are working." }); }
      catch (error) { return res.status(502).json({ error: error.message }); }
    }
    await savePrivate("mail", { url });
    res.json({ mail: Boolean(url) });
  } catch (error) { console.error("Mail address not saved:", error.message); res.status(500).json({ error: "The email setting could not be saved." }); }
});
app.post("/api/admin/orders/:id/email", requireAdmin, async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    await ensureSchema();
    const settings = await quoteSettings();
    const [order] = await database()`select order_number, customer_email, status, items, cost from orders where id = ${req.params.id}`;
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (!settings.mail) return res.status(409).json({ error: "Turn on email on the Overview tab first." });
    if (!order.customer_email) return res.status(400).json({ error: "This order has no email address. Add it with Edit order." });
    if (!order.cost || order.cost.rates.length !== order.items.length || !order.cost.rates.every(rate => rate > 0)) return res.status(400).json({ error: "Save every rate in Order cost first." });
    try { await mailCustomer(order, settings); } catch (error) { return res.status(502).json({ error: error.message }); }
    const [row] = await database()`update orders set emailed_at = now() where id = ${req.params.id} returning emailed_at`;
    res.json({ emailed_at: row?.emailed_at });
  } catch (error) { console.error("Bill email failed:", error.message); res.status(500).json({ error: "The email could not be sent." }); }
});

// Private customer list. Orders are the source for order history; this table keeps what the owner adds.
const mobileKey = value => {
  const digits = String(value ?? "").replace(/\D/g, "").replace(/^0+/, "");
  const key = digits.length === 10 ? "91" + digits : digits;
  return key.length >= 11 && key.length <= 15 ? key : "";
};
// The owner opened a payment reminder for this order in WhatsApp. Only the date is kept.
app.post("/api/admin/orders/:id/reminded", requireAdmin, async (req, res) => {
  try {
    if (!isPhotoId(req.params.id)) return res.status(400).json({ error: "Invalid order ID." });
    await ensureSchema();
    const rows = await database()`update orders set reminded_at = now() where id = ${req.params.id} returning id, reminded_at`;
    if (!rows.length) return res.status(404).json({ error: "Order not found." });
    res.json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("Payment reminder date failed:", error.message);
    res.status(500).json({ error: "Reminder date could not be saved." });
  }
});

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

// ---- website content. Everyone can read it; only the owner can change it.
// ---- website visits. "from" is sent once a day by each phone or computer, so its total is the number of visitors.
const VISIT_PAGES = new Set(["index", "products", "product", "catalogue", "printing", "calculator", "cart", "track", "contact", "about", "menu", "account", "privacy", "bag-printing-marathi", "bag-viewer", "cloth-shop-bags", "medical-shop-bags", "sweet-shop-bags", "grocery-shop-bags", "wedding-gift-bags"]);
const VISIT_FROM = new Set(["direct", "google", "facebook", "instagram", "whatsapp", "other"]);
app.post("/api/visits", limit("visit", 150, 6000), async (req, res) => {
  const page = String(req.body?.page ?? ""), bag = String(req.body?.bag ?? ""), from = String(req.body?.from ?? "");
  if (!VISIT_PAGES.has(page) || /bot|crawl|spider|headless|lighthouse/i.test(req.get("user-agent") || "")) return res.sendStatus(204);
  const seen = [["page", page]];
  if (page === "product" && /^[a-z0-9-]{1,40}( [0-9.x]{1,15})?$/.test(bag)) seen.push(["bag", bag]);
  if (VISIT_FROM.has(from)) seen.push(["from", from]);
  res.sendStatus(204);
  try {
    await ensureSchema();
    // the limit on different names keeps made-up bags from filling the table
    await database()`
      insert into site_visits (day, kind, name, count)
      select (now() at time zone 'Asia/Kolkata')::date, v.kind, v.name, 1
      from jsonb_to_recordset(${JSON.stringify(seen.map(([kind, name]) => ({ kind, name })))}::jsonb) as v(kind text, name text)
      where v.kind <> 'bag' or (select count(*) from site_visits s where s.day = (now() at time zone 'Asia/Kolkata')::date and s.kind = 'bag') < 150
      on conflict (day, kind, name) do update set count = site_visits.count + 1
    `;
  } catch (error) { console.error("Visit count failed:", error.message); }
});
app.get("/api/admin/visits", requireAdmin, async (_req, res) => {
  try {
    await ensureSchema();
    const rows = await database()`
      select ((now() at time zone 'Asia/Kolkata')::date - day)::int as ago, kind, name, count from site_visits
      where day > (now() at time zone 'Asia/Kolkata')::date - 30 order by day desc
    `;
    res.json({ visits: rows });
  } catch (error) {
    console.error("Visit list failed:", error.message);
    res.status(500).json({ error: "Visitors could not be loaded." });
  }
});

app.get("/api/content", limit("content", 200, 20000), async (_req, res) => {
  try {
    await ensureSchema();
    const rows = await database()`select key, data, updated_at from site_content`;
    res.json({ content: Object.fromEntries(rows.map(r => [r.key, r.data])), saved: Object.fromEntries(rows.map(r => [r.key, new Date(r.updated_at).toISOString()])) });
  } catch (error) {
    console.error("Content load failed:", error.message);
    res.status(500).json({ error: "Website content could not be loaded." });
  }
});

// Photos no longer shown anywhere are removed after a day, so an unsaved upload is not lost at once.
const clearPhotos = () => database()`
  delete from photos where created_at < now() - interval '1 day' and not exists (
    select 1 from site_content c, jsonb_array_elements(c.data) w where c.key = 'work' and w->>'photo' = photos.id::text)
`.catch(error => console.error("Photo clean-up failed:", error.message));

const knownPart = (req, res, next) => Object.hasOwn(CHECKS, req.params.key) ? next() : res.status(404).json({ error: "Unknown website part." });
app.post("/api/admin/content/:key", requireAdmin, knownPart, express.json({ limit: "1mb" }), async (req, res) => {
  const key = req.params.key;
  let data;
  try { data = CHECKS[key](req.body?.data); } catch (error) { return res.status(400).json({ error: error.message }); }
  try {
    await ensureSchema();
    // "saved" is the time of the copy the owner was editing. A newer copy from another phone is not overwritten.
    const before = clean(req.body?.saved, 40), json = JSON.stringify(data);
    const rows = before
      ? await database()`update site_content set data = ${json}::jsonb, updated_at = now() where key = ${key} and date_trunc('milliseconds', updated_at) = ${before}::timestamptz returning data, updated_at`
      : await database()`insert into site_content (key, data) values (${key}, ${json}::jsonb) on conflict (key) do nothing returning data, updated_at`;
    if (!rows.length) return res.status(409).json({ error: "This was changed on another phone or tab. Press Refresh, then make your change again." });
    if (key === "work") await clearPhotos();
    res.json({ ok: true, data: rows[0].data, saved: new Date(rows[0].updated_at).toISOString() });
  } catch (error) {
    console.error("Content save failed:", error.message);
    res.status(500).json({ error: "Changes could not be saved." });
  }
});

app.post("/api/admin/content/:key/reset", requireAdmin, knownPart, async (req, res) => {
  try {
    await ensureSchema();
    await database()`delete from site_content where key = ${req.params.key}`;
    if (req.params.key === "work") await clearPhotos();
    res.json({ ok: true });
  } catch (error) {
    console.error("Content reset failed:", error.message);
    res.status(500).json({ error: "Original could not be restored." });
  }
});

app.post("/api/admin/photos", requireAdmin, express.json({ limit: "3mb" }), async (req, res) => {
  try {
    const bytes = Buffer.from(String(req.body?.data ?? ""), "base64"), type = photoType(bytes);
    if (!type) return res.status(400).json({ error: "Please choose a JPG, PNG or WEBP photo." });
    if (bytes.length > 2 * 1024 * 1024) return res.status(413).json({ error: "This photo is too large." });
    await ensureSchema();
    const [{ count }] = await database()`select count(*)::int as count from photos`;
    if (count >= 200) return res.status(409).json({ error: "The photo store is full. Remove some photos first." });
    const rows = await database()`insert into photos (type, data) values (${type}, decode(${bytes.toString("base64")}, 'base64')) returning id`;
    res.status(201).json({ ok: true, id: rows[0].id });
  } catch (error) {
    console.error("Photo upload failed:", error.message);
    res.status(500).json({ error: "Photo could not be saved." });
  }
});

app.get("/api/photos/:id", limit("photo", 600, 40000), async (req, res) => {
  try {
    if (!isPhotoId(req.params.id)) return res.status(404).json({ error: "Photo not found." });
    await ensureSchema();
    const rows = await database()`select type, encode(data, 'base64') as data from photos where id = ${req.params.id}`;
    if (!rows.length) return res.status(404).json({ error: "Photo not found." });
    res.setHeader("Content-Type", rows[0].type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(Buffer.from(rows[0].data, "base64"));
  } catch (error) {
    console.error("Photo load failed:", error.message);
    res.status(500).json({ error: "Photo could not be loaded." });
  }
});

app.use((error, _req, res, _next) => {
  if (error.type === "entity.too.large") return res.status(413).json({ error: "This is too large to save." });
  if (error instanceof SyntaxError && "body" in error) return res.status(400).json({ error: "Invalid JSON body." });
  console.error("Unhandled API error:", error.message);
  res.status(500).json({ error: "Unexpected server error." });
});

app.listen(port, "0.0.0.0", () => console.log(`Jay Shankar Bag Printing API listening on ${port}`));
