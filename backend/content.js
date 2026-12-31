// Checks everything the owner saves from the admin page before it goes into the database.
// Each checker returns clean data, or throws an Error with a message the owner can understand.
export const SHAPES = ["d-cut", "u-cut", "loop-handle", "box", "side-gusset", "drawstring"];
const BUSINESSES = ["textile", "sweets", "grocery", "medical", "food", "events"];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const fail = message => { throw new Error(message); };
const text = (value, max, name, min = 0) => {
  const s = String(value ?? "").replace(/\s+/g, " ").trim();
  if (s.length < min) fail(`${name} is empty.`);
  if (s.length > max) fail(`${name} is too long. Use up to ${max} letters.`);
  return s;
};
const list = (value, max, name, min = 0) => {
  if (!Array.isArray(value)) fail(`${name} could not be read.`);
  if (value.length < min) fail(`Keep at least ${min} in ${name}.`);
  if (value.length > max) fail(`Too many in ${name}. Use up to ${max}.`);
  return value.map(v => v && typeof v === "object" ? v : {});
};
// optional Marathi text for the same fields
const marathi = (record, limits) => {
  const out = {};
  for (const [field, max] of Object.entries(limits)) {
    const s = text(record.mr?.[field], max, "Marathi text");
    if (s) out[field] = s;
  }
  return Object.keys(out).length ? { mr: out } : {};
};
const amount = (value, name, needed) => {
  if (value === null || value === undefined || value === "") return needed ? fail(`${name} is empty.`) : null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > 10000) fail(`${name} must be a number above 0.`);
  return Math.round(n * 100) / 100;
};
const unique = (records, field, name) => {
  const seen = new Set();
  for (const r of records) {
    const key = r[field].toLowerCase();
    if (seen.has(key)) fail(`${name} "${r[field]}" is there two times.`);
    seen.add(key);
  }
  return records;
};
const webLink = (value, name) => {
  const s = text(value, 500, name);
  if (s && !/^https:\/\/[^\s"'<>]+$/.test(s)) fail(`${name} must be a full link that starts with https://`);
  return s;
};
// a page of this website, or a full https link
const pageLink = value => {
  const s = text(value, 300, "Button link", 1);
  if (!/^[a-z0-9-]+\.html([?#][^\s"'<>]*)?$/i.test(s) && !/^https:\/\/[^\s"'<>]+$/.test(s)) fail("Button link must be a page of this website or start with https://");
  return s;
};
const word = (value, name) => /^[a-z0-9-]{1,40}$/.test(String(value)) ? String(value) : fail(`${name} is not correct.`);

export const CHECKS = {
  products(value) {
    const out = unique(list(value, 40, "bags", 1).map(p => {
      const name = text(p.name, 60, "Bag name", 1);
      return {
        id: word(p.id, "Bag ID"), name,
        desc: text(p.desc, 400, `Description of ${name}`), uses: text(p.uses, 200, `Best for of ${name}`),
        shape: SHAPES.includes(p.shape) ? p.shape : fail(`Choose a 3D shape for ${name}.`),
        hidden: p.hidden === true,
        biz: BUSINESSES.filter(b => Array.isArray(p.biz) && p.biz.includes(b)),
        sizes: unique(list(p.sizes ?? [], 40, `sizes of ${name}`).map(s => {
          const size = String(s.size ?? "").toLowerCase().replace(/[×*]/g, "x").replace(/inch(es)?|["″\s]/g, "");
          if (!/^\d{1,2}(\.\d)?x\d{1,2}(\.\d)?$/.test(size)) fail(`Write each size of ${name} like 12x16.`);
          return { size, gsm: text(s.gsm, 20, "GSM"), one: amount(s.one, `1 piece rate of ${size}`), bulk: amount(s.bulk, `Rate of ${name} ${size} for 1000 bags`, true),
            r500: amount(s.r500, `Rate of ${name} ${size} for 500 bags`), r2000: amount(s.r2000, `Rate of ${name} ${size} for 2000 bags`), r5000: amount(s.r5000, `Rate of ${name} ${size} for 5000 bags`), shop: s.shop !== false };
        }), "size", `${name} size`),
        ...marathi(p, { name: 60, desc: 400, uses: 200 })
      };
    }), "id", "Bag ID");
    if (out.every(p => p.hidden)) fail("Show at least 1 bag on the website.");
    return out;
  },
  colours: value => unique(list(value, 30, "colours", 1).map(c => ({
    name: text(c.name, 30, "Colour name", 1),
    hex: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex.toLowerCase() : fail("Choose a colour."),
    ...marathi(c, { name: 30 })
  })), "name", "Colour"),
  shop(value) {
    const s = value && typeof value === "object" ? value : {};
    const whatsapp = String(s.whatsapp ?? "").replace(/\D/g, "");
    if (!/^\d{11,15}$/.test(whatsapp)) fail("Write the WhatsApp number with 91 in front, like 91XXXXXXXXXX.");
    const phone = text(s.phone, 20, "Phone number", 10);
    if (!/^\+?[0-9 ()-]+$/.test(phone)) fail("Phone number can have only digits.");
    const upi = String(s.upi ?? "").replace(/\s/g, ""), advance = Number(s.advance ?? 50);
    if (upi && !/^[a-z0-9._-]{2,100}@[a-z0-9]{2,64}$/i.test(upi)) fail("Write the UPI ID like name@bank.");
    if (!Number.isInteger(advance) || advance < 1 || advance > 100) fail("Advance must be a whole number from 1 to 100.");
    return {
      whatsapp, phone, address: text(s.address, 200, "Address", 5), short: text(s.short, 40, "Short address", 1),
      hours: text(s.hours, 100, "Opening hours", 1), gst: text(s.gst, 20, "GST number"), upi, advance,
      ...Object.fromEntries([["instagram", "Instagram"], ["facebook", "Facebook"], ["google", "Google Maps"], ["indiamart", "IndiaMART"], ["flipkart", "Flipkart"], ["amazon", "Amazon"]].map(([k, n]) => [k, webLink(s[k], n + " link")]))
    };
  },
  slides: value => list(value, 6, "banners", 1).map(s => ({
    title: text(s.title, 90, "Banner title", 1), button: text(s.button, 30, "Button text", 1),
    link: pageLink(s.link), design: word(s.design, "Banner bag"), ...marathi(s, { title: 90, button: 30 })
  })),
  work: value => list(value, 40, "photos").map(w => ({
    photo: UUID.test(w.photo) || /^work-[a-z0-9-]+\.webp$/.test(w.photo) ? w.photo : fail("Choose a photo."),
    caption: text(w.caption, 60, "Photo name", 1), ...marathi(w, { caption: 60 })
  })),
  styles: value => list(value, 24, "styles").map(s => ({
    design: word(s.design, "Style"), caption: text(s.caption, 60, "Style name", 1), ...marathi(s, { caption: 60 })
  })),
  faq: value => list(value, 30, "questions").map(f => ({
    q: text(f.q, 200, "Question", 1), a: text(f.a, 1000, "Answer", 1), ...marathi(f, { q: 200, a: 1000 })
  })),
  // changed page text: { "original text": { en, mr, hi } }
  texts(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail("Page text could not be read.");
    const rows = Object.entries(value);
    if (rows.length > 600) fail("Too many changed texts.");
    return Object.fromEntries(rows.map(([from, to]) => [text(from, 1500, "Text", 1),
      Object.fromEntries(["en", "mr", "hi"].map(l => [l, text(to?.[l], 1500, "Text")]).filter(([, s]) => s))])
      .filter(([from, to]) => from !== "__proto__" && Object.keys(to).length));
  }
};

export const isPhotoId = value => UUID.test(String(value));
// The type comes from the file itself, never from what the browser says.
export function photoType(bytes) {
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return "";
}
