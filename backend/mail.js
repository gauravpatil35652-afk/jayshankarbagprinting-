// Emails go out through the shop's own Gmail. The owner puts a small script in Google Apps Script (mail-script.txt) and saves
// its web address in the admin page. Render's free plan blocks the normal mail ports; this uses a plain https request.
// The address works like a password: it stays in the database and is never sent back to a browser.
export const isMailUrl = url => /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/.test(url);
export const isEmail = value => value.length <= 120 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(value);

// Without "to" the script sends to the owner. There is no second try: Google may have sent the mail even when the answer is lost.
export async function sendMail(url, message) {
  let result;
  try {
    const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(40000), headers: { "Content-Type": "application/json" }, body: JSON.stringify(message) });
    result = await response.json();
  } catch { throw new Error("Gmail did not answer. Check the script address in the email settings."); }
  if (result?.ok !== true) throw new Error(/quota|too many/i.test(String(result?.error)) ? "Today's Gmail limit is used up. Try again tomorrow." : "Gmail could not send the email.");
}

const one = value => String(value ?? "").replace(/\s+/g, " ").trim();
const html = value => one(value).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const count = n => Number(n).toLocaleString("en-IN");

export function ownerMail(order, admin) {
  const bags = count(order.items.reduce((sum, item) => sum + Number(item.quantity), 0));
  const lines = order.items.flatMap((item, n) => [
    `${n + 1}. ${one(item.product_name)}, ${one(item.colour)}, ${one(item.size)}: ${count(item.quantity)} bags`,
    item.front_text && `   Front: ${one(item.front_text)}`, item.back_text && `   Back: ${one(item.back_text)}`,
    item.files && "   Logo or design: see the admin page"]);
  return { subject: `New order: ${one(order.name)}, ${bags} bags (${order.number})`,
    text: ["नवीन ऑर्डर / New order", "", `Order: ${order.number}`, `Name: ${one(order.name)}`, `Mobile: ${one(order.mobile)}`, order.email && `Email: ${order.email}`, `Address: ${one(order.address)}`,
      order.printText && `Text to print: ${one(order.printText)}`, "", ...lines, "",
      order.quote ? `Quotation: ${money(order.quote.total)}` : "No quotation was made: set the rate in Order cost.", "", `Open orders: ${admin}`].filter(line => line || line === "").join("\n") };
}

// The quotation or bill for the customer. Anyone can type any email address on the website, so nothing free that the visitor
// typed is in this mail: bag names come from the owner's list, a colour is shown only when it is a short word, and the name and print text are left out.
export function customerMail({ number, status, items, cost }, shop, products, track) {
  const rated = cost && cost.rates.length === items.length && cost.rates.every(rate => rate > 0);
  const quote = status === "Pending", title = quote ? "Quotation" : "Bill", marathi = quote ? "कोटेशन" : "बिल";
  const rows = items.map((item, n) => {
    const name = [products.find(p => p.id === item.product_id)?.name || "Bag", /^[\p{L}\p{M} -]{1,20}$/u.test(one(item.colour)) ? one(item.colour) : "", one(item.size).replace(/[^\d.x× ]/gi, "").slice(0, 12)].filter(Boolean).join(", ");
    return [name, count(item.quantity), rated ? money(cost.rates[n]) : "—", rated ? money(cost.rates[n] * item.quantity) : "—"];
  });
  const total = rated ? rupee(items.reduce((sum, item, n) => sum + cost.rates[n] * Number(item.quantity), 0) + cost.other - cost.discount) : 0;
  const sums = rated ? [cost.other && ["Printing / delivery", money(cost.other)], cost.discount && ["Discount", "-" + money(cost.discount)], ["Total", money(total)],
    ...(cost.advance || !quote ? [["Received", money(cost.advance)], ["Balance", money(rupee(total - cost.advance))]] : [])].filter(Boolean) : [];
  const say = rated
    ? quote ? ["तुमच्या ऑर्डरचं कोटेशन खाली आहे. काम सुरू करण्यापूर्वी डिझाईन, डिलिव्हरी आणि अंतिम रक्कम आम्ही पक्की करू.", "Here is the quotation for your order. We confirm the design, delivery and final amount before the work starts."]
      : ["तुमच्या ऑर्डरचं बिल खाली आहे.", "Here is the bill for your order."]
    : ["तुमची ऑर्डर मिळाली. दर ठरवून आम्ही लवकरच कळवतो.", "We got your order. We will tell you the rate soon."];
  const foot = [shop.address, shop.phone, shop.gst && "GST: " + shop.gst].filter(Boolean);
  const ignore = "तुम्ही ऑर्डर दिली नसेल तर हा मेल सोडून द्या. / If you did not order, ignore this email.";
  const cell = 'style="padding:8px;border-bottom:1px solid #cfd8d2;text-align:', td = (v, side = "right") => `<td ${cell}${side}">${html(v)}</td>`;
  return {
    subject: rated ? `${marathi} / ${title} ${number}: Jay Shankar Bag Printing` : `ऑर्डर मिळाली / Order received ${number}: Jay Shankar Bag Printing`,
    text: ["Jay Shankar Bag Printing", "", ...say, "", `Order: ${number}`, ...rows.map((r, n) => `${n + 1}. ${r[0]}: ${r[1]} bags${rated ? ` x ${r[2]} = ${r[3]}` : ""}`), "", ...sums.map(s => s.join(": ")), "", `ऑर्डर पाहा / Track your order: ${track}`, "", ...foot, "", ignore].join("\n"),
    html: `<div style="font:16px/1.5 sans-serif;color:#14231b;max-width:600px"><h2 style="color:#0f5e3b;margin:0">Jay Shankar Bag Printing</h2><p>${say.map(html).join("<br>")}</p><p><b>${html(rated ? title : "Order")} ${html(number)}</b></p>`
      + `<table style="border-collapse:collapse;width:100%"><tr><th ${cell}left">Bag</th><th ${cell}right">Quantity</th><th ${cell}right">Rate</th><th ${cell}right">Amount</th></tr>${rows.map(r => `<tr>${td(r[0], "left")}${td(r[1])}${td(r[2])}${td(r[3])}</tr>`).join("")}`
      + sums.map(([k, v]) => `<tr><td colspan="3" ${cell}right"><b>${html(k)}</b></td><td ${cell}right"><b>${html(v)}</b></td></tr>`).join("")
      + `</table><p><a href="${html(track)}">ऑर्डर पाहा / Track your order</a></p><p>${foot.map(html).join("<br>")}</p><p style="color:#53625a;font-size:13px">${html(ignore)}</p></div>`
  };
}
const rupee = n => Math.round(n * 100) / 100;
