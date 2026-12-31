// PRODUCTS. price = approximate market range [low, high] in rupees per bag, or null.
// Change these to your own rates, e.g. price: [4.5, 4.5]
const PRODUCTS = [
  {
    "id": "d-cut",
    "name": "D-Cut Bags",
    "desc": "Flat bags with a punched handle. Common for garment, medical and gift shops.",
    "price": null
  },
  {
    "id": "u-cut",
    "name": "U-Cut Bags",
    "desc": "Vest-style bags. Handy for grocery, vegetable and sweet shops.",
    "price": null
  },
  {
    "id": "loop-handle",
    "name": "Loop Handle Bags",
    "desc": "Stitched or sealed handles for showrooms, events and promotions.",
    "price": null
  },
  {
    "id": "box",
    "name": "Box Bags",
    "desc": "Gusseted bags that stand upright. Good for boutiques, sweets and return gifts.",
    "price": null
  },
  {
    "id": "side-gusset",
    "name": "Side Gusset Bags",
    "desc": "Folded sides give extra room for bulky items.",
    "price": null
  },
  {
    "id": "drawstring",
    "name": "Drawstring Bags",
    "desc": "Pull-cord closing. Useful for kits, shoes and gifts.",
    "price": null
  }
];
const COLOURS = ["White","Milky White","Brown","Custom Colour"];
const PRINT_COLOURS = ["Single Colour","2 Colour","Multi Colour"];

const KEY = "jsbp-cart";
let memory = [];
function getCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) memory = saved.filter(i => PRODUCTS.some(p => p.id === i.id));
  } catch (e) {}
  return memory;
}
function setCart(cart) {
  memory = cart;
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {}
  badge();
}
function badge() {
  document.querySelectorAll(".count").forEach(el => el.textContent = getCart().length);
}
const product = id => PRODUCTS.find(p => p.id === id);
const money = n => n % 1 ? n.toFixed(2) : n.toLocaleString("en-IN");
const range = (a, b) => "\u20B9" + money(a) + (a === b ? "" : "\u2013" + money(b));
const priceText = p => p.price ? "Approx. " + range(...p.price) + " / bag" : "Price on request";
const options = list => list.map(c => `<option>${c}</option>`).join("");

function card(p) {
  return `<article class="card" data-id="${p.id}">
    <img data-bag="${p.id}" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="${p.name} bag">
    <h3>${p.name}</h3><p>${p.desc}</p><p class="price">${priceText(p)}</p><a class="details-link" href="product.html?id=${p.id}">View product details →</a>
    <form class="add">
      <label>Colour<select name="colour">${options(p.id === "d-cut" ? COLOURS : ["White","Black","Brown","Red","Blue","Green","Custom Colour"])}</select></label>
      <label>Size (inch)<input name="size" placeholder="e.g. 12x16" required></label>
      <label>Quantity<input name="qty" type="number" min="1" value="100" required></label>
      <button class="btn">Add to cart</button>
      <p class="added" role="status"></p>
    </form></article>`;
}

const shop = document.getElementById("shop");
if (shop) {
  const search = document.getElementById("search");
  shop.innerHTML = PRODUCTS.map(card).join("");
  if (search) search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    shop.querySelectorAll(".card").forEach(el => {
      const p = product(el.dataset.id);
      el.hidden = !(p.name + " " + p.desc).toLowerCase().includes(q);
      if (!el.hidden) shown++;
    });
    document.getElementById("none").hidden = shown > 0;
  });
  shop.addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target, id = f.closest(".card").dataset.id;
    const cart = getCart();
    cart.push({ id, colour: f.elements.colour.value, size: f.elements.size.value.trim(), qty: Number(f.elements.qty.value) });
    setCart(cart);
    f.querySelector(".added").innerHTML = 'Added. <a href="cart.html">View cart</a>';
  });
}

const list = document.getElementById("cart");
if (list) {
  const checkout = document.getElementById("checkout");
  const draw = () => {
    const cart = getCart();
    checkout.hidden = !cart.length;
    if (!cart.length) {
      list.innerHTML = '<div class="empty-cart"><h2>Your cart is empty.</h2><p><a class="btn" href="products.html">Browse bags</a></p></div>';
      return;
    }
    let low = 0, high = 0, unpriced = false;
    list.innerHTML = cart.map((i, n) => {
      const p = i.rate ? { ...product(i.id), price: [i.rate, i.rate] } : product(i.id);
      if (!p.price) unpriced = true; else { low += p.price[0] * i.qty; high += p.price[1] * i.qty; }
      return `<div class="row"><img data-bag="${p.id}" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="">
        <div><strong>${p.name}</strong><br><span></span><br><small class="cart-print"></small><br>${priceText(p)}</div>
        <label>Qty<input type="number" min="1" value="${Number(i.qty)}" data-n="${n}"></label>
        <button type="button" class="btn ghost" data-remove="${n}">Remove</button></div>`;
    }).join("") + `<p class="price">${unpriced ? "Total: we will confirm on WhatsApp" : "Approx. total: " + range(Math.round(low), Math.round(high))}</p>`;
    list.querySelectorAll(".row strong + br + span").forEach((s, n) => s.textContent = cart[n].colour + ", size " + cart[n].size);
    list.querySelectorAll(".cart-print").forEach((s, n) => {
      const item = cart[n], details = [];
      if (item.frontText) details.push(["Front side", item.frontText]);
      if (item.backText) details.push(["Back side", item.backText]);
      if (item.logoUploaded) details.push(["Logo uploaded"]);
      if (item.notes) details.push(...item.notes.split(" | ").filter(t => !t.startsWith("Print colours: ")).map(t => /^(Design|Line|Phone|Address|Print colours): /.test(t) ? t.split(/: (.*)/s).slice(0, 2) : ["Notes", t]));
      s.replaceChildren(...details.map(([label, value]) => {
        const line = document.createElement("span"), name = document.createElement("span");
        name.textContent = label; line.append(name, value ? ": " + value : "");
        return line;
      }));
      s.hidden = !details.length;
      // the customer's own design instead of the sample bag
      const pic = s.closest(".row").querySelector("img");
      if (/^data:image\//.test(item.thumb || "")) { pic.removeAttribute("data-bag"); pic.src = item.thumb; pic.className = "my-design"; }
    });
  };
  list.addEventListener("change", e => {
    const n = e.target.dataset.n, cart = getCart();
    if (n === undefined) return;
    cart[n].qty = Math.max(1, Math.floor(Number(e.target.value)) || 1);
    setCart(cart); draw();
  });
  list.addEventListener("click", e => {
    const n = e.target.dataset.remove;
    if (n === undefined) return;
    const cart = getCart(); cart.splice(Number(n), 1); setCart(cart); draw();
  });
  checkout.addEventListener("submit", async e => {
    e.preventDefault();
    const submit = checkout.querySelector('button[type="submit"],button:not([type])');
    if (submit) { submit.disabled = true; submit.textContent = "Preparing order…"; }
    try {
      const d = new FormData(checkout);
      let orderId = "";
      const items = getCart().map(i => ({
        product_id: i.id, product_name: product(i.id).name, colour: i.colour,
        size: i.size, quantity: Number(i.qty), rate: i.rate || null,
        front_text: i.frontText || "", back_text: i.backText || "",
        notes: i.notes || "", print_ink: i.printInk || "", print_font: i.printFont || ""
      }));
      const customer = { name: String(d.get("name") || "").trim(), mobile: String(d.get("mobile") || "").trim(),
        address: String(d.get("address") || "").trim(), print_text: String(d.get("print") || "").trim() };
      const key = JSON.stringify([customer, items]);
      let last = {};
      try { last = JSON.parse(localStorage.getItem("jsbp-pending-order") || "{}"); } catch (e) {}
      orderId = last.key === key ? last.id
        : "JSBP-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
      localStorage.setItem("jsbp-pending-order", JSON.stringify({ key, id: orderId }));
      const payload = { order_number: orderId, customer_name: customer.name, customer_mobile: customer.mobile,
        delivery_address: customer.address, print_text: customer.print_text, items, status: "Pending" };
      const cfg = window.JSBP_CONFIG || {};
      let savedOnline = false;
      if (cfg.apiBase) {
        let response = null, result = {};
        const abort = new AbortController();
        document.getElementById("sent").textContent = "Saving your order. This can take up to a minute…";
        const timer = setTimeout(() => abort.abort(), 70000);
        try {
          response = await fetch(cfg.apiBase.replace(/\/$/, "") + "/api/orders", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
            signal: abort.signal
          });
          result = await response.json();
        } catch (error) {
          console.warn("Order server unavailable:", error.message);
        } finally {
          clearTimeout(timer);
        }
        // Wrong details are shown to the customer. Any server problem goes to WhatsApp instead.
        if (response && response.status === 400) throw new Error(result.error || "Please check your details.");
        if (response && response.ok && result.order) {
          orderId = result.order.order_number;
          payload.order_number = orderId;
          savedOnline = true;
        }
      }
      if (!savedOnline) {
        const localOrders = JSON.parse(localStorage.getItem("jsbp-local-orders") || "[]");
        localOrders.unshift({ ...payload, created_at: new Date().toISOString(), local_only: true });
        localStorage.setItem("jsbp-local-orders", JSON.stringify(localOrders));
      }
      // remembered for the "You" page and order tracking on this device
      try {
        if (d.get("remember")) {
          const mine = JSON.parse(localStorage.getItem("jsbp-my-orders") || "[]").filter(o => o.id !== orderId);
          mine.unshift({ id: orderId, mobile: customer.mobile, date: new Date().toISOString(), saved: savedOnline, items: getCart() });
          localStorage.setItem("jsbp-my-orders", JSON.stringify(mine.slice(0, 20)));
          localStorage.setItem("jsbp-me", JSON.stringify({ name: customer.name, mobile: customer.mobile, address: customer.address }));
        }
      } catch (e) {}
      const lines = items.map((i,n) => `${n+1}. ${i.product_name} - ${i.colour}, ${i.size}, qty ${i.quantity}${i.front_text ? "\n   Front: "+i.front_text : ""}${i.back_text ? "\n   Back: "+i.back_text : ""}${i.notes ? "\n   Notes: "+i.notes : ""}`).join("\n");
      const message = `New order: ${orderId}\n${lines}\n\nName: ${customer.name}\nMobile: ${customer.mobile}\nAddress: ${customer.address}\nText to print: ${customer.print_text}\n\nOnline order record: ${savedOnline ? "Saved" : "Not saved"}`
        + (savedOnline ? `\nTrack: ${new URL("track.html?order=" + orderId, location.href).href}` : "");
      document.getElementById("sent").textContent = savedOnline
        ? "Order saved successfully. WhatsApp will open to notify our team."
        : "WhatsApp will open. Please press Send to place your order.";
      if (savedOnline) {
        const link = document.createElement("a");
        link.href = "track.html?order=" + encodeURIComponent(orderId);
        link.textContent = "Track your order";
        document.getElementById("sent").append(" ", orderId, " ", link);
      }
      const url = `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`;
      // Keep the cart if the order was not saved, so the customer can send it again.
      if (savedOnline) { localStorage.removeItem("jsbp-pending-order"); setCart([]); draw(); }
      // Phones can block a new tab after waiting for the server; then open in this tab.
      if (!window.open(url, "_blank")) window.location.href = url;
    } catch (err) {
      document.getElementById("sent").textContent = "Order could not be saved: " + (err.message || "Please try WhatsApp enquiry.");
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = "Place order on WhatsApp"; }
    }
  });
  draw();
  const api = (window.JSBP_CONFIG || {}).apiBase;
  if (api && getCart().length) fetch(api.replace(/\/$/, "") + "/api/health").catch(() => {});
}
badge();

const catalogue = document.getElementById("catalogue");
if (catalogue) catalogue.addEventListener("click", e => {
  const b = e.target.closest("button[data-size]");
  if (!b) return;
  const cart = getCart();
  cart.push({ id: "d-cut", colour: b.dataset.colour, size: b.dataset.size, qty: 100, rate: Number(b.dataset.rate) });
  setCart(cart);
  document.getElementById("catmsg").textContent = "Added " + b.dataset.colour + " " + b.dataset.size + " to cart.";
  b.textContent = "Added \u2713";
});
