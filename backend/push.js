import crypto from "node:crypto";

// New order alerts for the owner's phone (Web Push).
// The message is empty on purpose: no customer detail goes through Google, Apple or Mozilla.
// admin-sw.js shows a fixed text and opens the admin page.
const SERVICES = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const MAX_DEVICES = 10;
const b64 = value => Buffer.from(value).toString("base64url");

export function isPushAddress(value) {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && SERVICES.test(url.hostname);
  } catch { return false; }
}

let tables;
function ready(sql) {
  tables ??= sql`
    create table if not exists public.push_keys (id int primary key check (id = 1), key jsonb not null)
  `.then(() => sql`
    create table if not exists public.push_devices (
      address text primary key,
      created_at timestamptz not null default now()
    )
  `).catch(error => { tables = undefined; throw error; });
  return tables;
}
// The signing key is made once and stays in the database.
async function signingKey(sql) {
  await ready(sql);
  let rows = await sql`select key from push_keys where id = 1`;
  if (!rows.length) {
    const fresh = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
    await sql`insert into push_keys (id, key) values (1, ${JSON.stringify(fresh)}::jsonb) on conflict (id) do nothing`;
    rows = await sql`select key from push_keys where id = 1`;
  }
  return rows[0].key;
}
const publicKey = key => Buffer.concat([Buffer.from([4]), Buffer.from(key.x, "base64url"), Buffer.from(key.y, "base64url")]).toString("base64url");

export async function pushPublicKey(sql) { return publicKey(await signingKey(sql)); }

export async function addDevice(sql, address) {
  await ready(sql);
  await sql`insert into push_devices (address) values (${address}) on conflict (address) do nothing`;
  await sql`delete from push_devices where address not in (select address from push_devices order by created_at desc limit ${MAX_DEVICES})`;
}
export async function removeDevice(sql, address) {
  await ready(sql);
  await sql`delete from push_devices where address = ${address}`;
}

async function send(sql, key, address, site) {
  const head = b64(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = b64(JSON.stringify({ aud: new URL(address).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: site }));
  const signature = crypto.sign("sha256", Buffer.from(`${head}.${claims}`), { key: crypto.createPrivateKey({ key, format: "jwk" }), dsaEncoding: "ieee-p1363" });
  const response = await fetch(address, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { Authorization: `vapid t=${head}.${claims}.${b64(signature)}, k=${publicKey(key)}`, TTL: "86400", Urgency: "high", "Content-Length": "0" }
  });
  // the phone turned alerts off or removed the app
  if (response.status === 404 || response.status === 410) await removeDevice(sql, address);
  return response.ok;
}
// Sends to one saved device (test) or to all of them. Returns how many were accepted.
export async function sendAlert(sql, site, only) {
  await ready(sql);
  const devices = (await sql`select address from push_devices`).map(d => d.address).filter(a => !only || a === only);
  if (!devices.length) return 0;
  const key = await signingKey(sql);
  const results = await Promise.allSettled(devices.map(a => send(sql, key, a, site)));
  return results.filter(r => r.status === "fulfilled" && r.value).length;
}
