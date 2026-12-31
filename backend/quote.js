// The automatic quotation: the owner's saved rates are put on every new order. Only rates the owner has set are used,
// never a rate that the visitor's browser sends.
import { readFileSync } from "node:fs";
import vm from "node:vm";

// The built-in bags and rates, used until the owner saves the Products tab. content.js is the one place where they are written.
export const DEFAULT_PRODUCTS = (() => {
  try {
    const code = readFileSync(new URL("../content.js", import.meta.url), "utf8");
    return JSON.parse(vm.runInNewContext(code.slice(0, code.indexOf("\n};") + 3) + "JSON.stringify(SITE_DEFAULTS.products)"));
  } catch (error) { console.error("Built-in rates could not be read:", error.message); return []; }
})();

// the same rules as sizeKey and tierRate in content.js
export const sizeKey = s => String(s ?? "").toLowerCase().replace(/[×*]/g, "x").replace(/inch(es)?|in\b|["″\s]/g, "");
const TIERS = [[500, "r500"], [1000, "bulk"], [2000, "r2000"], [5000, "r5000"]];
const tierRate = (s, qty) => s ? TIERS.reduce((now, [from, field]) => qty >= from && Number(s[field]) || now, Number(s.bulk)) || 0 : 0;
const rupees = n => Math.round(n * 100) / 100;

export const NO_STANDARD = { auto: true, other: 0, rates: [] };
// What the owner saves once: a rate for sizes that have no rate on the website, the own cost of a bag, and the charge for each order
export function checkStandard(value) {
  const fail = message => { throw new Error(message); };
  const amount = (v, max) => { const n = v === "" || v == null ? 0 : Number(v); return Number.isFinite(n) && n >= 0 && n <= max ? rupees(n) : fail("Please enter valid amounts."); };
  if (!value || !Array.isArray(value.rates) || value.rates.length > 300) fail("The rates could not be read.");
  const seen = new Set();
  const rates = value.rates.map(r => {
    const id = String(r?.product_id ?? ""), size = sizeKey(r?.size), from = Number(r?.from), rate = amount(r?.rate, 10000), expense = amount(r?.expense, 10000);
    if (!/^[a-z0-9-]{1,40}$/.test(id)) fail("Choose a bag type.");
    if (!/^\d{1,2}(\.\d)?x\d{1,2}(\.\d)?$/.test(size)) fail("Write each size like 12x16.");
    if (!Number.isInteger(from) || from < 1 || from > 1000000) fail("Write the quantity from which the rate applies.");
    if (!rate && !expense) fail(`Fill in a rate or your cost for ${size}.`);
    const key = [id, size, from].join("|");
    if (seen.has(key)) fail(`${size} from ${from} bags is there two times.`);
    seen.add(key);
    return { product_id: id, size, from, rate, expense };
  });
  return { auto: value.auto !== false, other: amount(value.other, 1e7), rates };
}

// The cost of a new order from the saved rates, or nothing when a bag has no rate yet.
// typed = the owner typed the order in, so a rate in it is the owner's own
export function standardCost(items, products, standard, typed) {
  if (!standard.auto) return null;
  let expense = 0, whole = true;
  const rates = items.map(item => {
    const size = sizeKey(item.size), qty = Number(item.quantity);
    const rows = standard.rates.filter(r => r.product_id === item.product_id && r.size === size && r.from <= qty).sort((a, b) => b.from - a.from);
    const cost = rows.find(r => r.expense)?.expense;
    if (cost) expense += cost * qty; else whole = false;
    return typed && Number(item.rate) > 0 && Number(item.rate) <= 1e8 ? Number(item.rate)
      : tierRate(products.find(p => p.id === item.product_id)?.sizes?.find(s => s.size === size), qty) || rows.find(r => r.rate)?.rate || 0;
  });
  if (!rates.every(rate => rate > 0)) return null;
  return { rates, other: standard.other, discount: 0, advance: 0, expense: whole ? rupees(expense) : 0, auto: true };
}

// The part of the cost that the customer may see. The owner's expense is never in it.
export function quoteFor({ status, items, cost }) {
  if (status !== "Pending" || !cost || cost.rates.length !== items.length || !cost.rates.every(rate => rate > 0)) return null;
  const total = rupees(items.reduce((sum, item, n) => sum + cost.rates[n] * Number(item.quantity), 0) + cost.other - cost.discount);
  return total > 0 ? { rates: cost.rates, other: cost.other, discount: cost.discount, received: cost.advance, total, auto: cost.auto === true } : null;
}
