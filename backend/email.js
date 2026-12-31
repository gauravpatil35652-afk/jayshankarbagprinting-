// Emails the owner when a customer places an order. Uses Resend's web address, because Render's free plan blocks the
// normal mail ports. Off until RESEND_API_KEY and ORDER_EMAIL are set in Render. Never put either of them in this repository.
const ADMIN_PAGE = "/jayshankarbagprinting-/admin.html#pending";
// Without an own domain Resend sends only from this address, and only to the email of the Resend account itself.
const FROM = "Jay Shankar Orders <onboarding@resend.dev>";
const settings = () => ({ key: (process.env.RESEND_API_KEY || "").trim(), to: (process.env.ORDER_EMAIL || "").trim() });
export const emailReady = () => { const { key, to } = settings(); return Boolean(key && to); };

const wait = ms => new Promise(done => setTimeout(done, ms));
async function post(message, id) {
  const { key, to } = settings();
  for (let attempt = 1; ; attempt++) {
    let status = 0;
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
        // the same id on a second try, so the owner never gets one order twice
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": id },
        body: JSON.stringify({ from: FROM, to: [to], ...message })
      });
      if (response.ok) return;
      status = response.status;
    } catch { /* no answer: tried once more below */ }
    if (attempt === 2 || (status && status !== 429 && status < 500)) {
      throw Object.assign(new Error(status ? `email service answered ${status}` : "email service did not answer"), { status });
    }
    await wait(2000);
  }
}

const one = value => String(value ?? "").replace(/\s+/g, " ").trim();
// Plain text only, so nothing a customer types can become a button or a picture in the email.
export function sendOrderEmail(order, site) {
  const bags = order.items.reduce((sum, item) => sum + Number(item.quantity), 0).toLocaleString("en-IN");
  const lines = order.items.flatMap((item, n) => [
    `${n + 1}. ${one(item.product_name)}, ${one(item.colour)}, ${one(item.size)}: ${Number(item.quantity).toLocaleString("en-IN")} bags`,
    item.front_text && `   Front: ${one(item.front_text)}`, item.back_text && `   Back: ${one(item.back_text)}`,
    item.files && "   Logo or design: see the admin page"
  ]);
  return post({
    subject: `New order: ${one(order.name)}, ${bags} bags (${order.number})`,
    text: ["नवीन ऑर्डर / New order", "", `Order: ${order.number}`, `Name: ${one(order.name)}`, `Mobile: ${one(order.mobile)}`, `Address: ${one(order.address)}`,
      order.printText && `Text to print: ${one(order.printText)}`, "", ...lines, "", `Open orders: ${site}${ADMIN_PAGE}`].filter(line => line || line === "").join("\n")
  }, "order-" + order.number);
}
export const sendTestEmail = site => post({
  subject: "Test: order emails are working",
  text: `ऑर्डरचे मेल सुरू झाले आहेत. / Order emails are working.\n\nOpen orders: ${site}${ADMIN_PAGE}`
}, "test-" + Date.now());
