// PRODUCTS. price = approximate market range [low, high] in rupees per bag, or null.
// Change these to your own rates, e.g. price: [4.5, 4.5]
const PRODUCTS = [
  {
    "id": "d-cut",
    "name": "D-Cut Bags",
    "desc": "Flat bags with a punched handle. Common for garment, medical and gift shops.",
    "price": [4, 8]
  },
  {
    "id": "u-cut",
    "name": "U-Cut Bags",
    "desc": "Vest-style bags. Handy for grocery, vegetable and sweet shops.",
    "price": [3, 15]
  },
  {
    "id": "loop-handle",
    "name": "Loop Handle Bags",
    "desc": "Stitched or sealed handles for showrooms, events and promotions.",
    "price": [8, 25]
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
    "price": [15, 19]
  },
  {
    "id": "drawstring",
    "name": "Drawstring Bags",
    "desc": "Pull-cord closing. Useful for kits, shoes and gifts.",
    "price": [5, 25]
  }
];
const COLOURS = ["Red","Blue","Green","Orange","Purple","Pink","Black","Maroon","White","Yellow"];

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
const range = (a, b) => "\u20B9" + a + (a === b ? "" : "\u2013" + b);
const priceText = p => p.price ? "Approx. " + range(...p.price) + " / bag" : "Price on request";
const options = list => list.map(c => `<option>${c}</option>`).join("");

function card(p) {
  return `<article class="card" data-id="${p.id}">
    <img src="images/${p.id}.svg" alt="${p.name} drawing">
    <h3>${p.name}</h3><p>${p.desc}</p><p class="price">${priceText(p)}</p><a class="details-link" href="product.html?id=${p.id}">View product details →</a>
    <form class="add">
      <label>Colour<select name="colour">${options(COLOURS)}</select></label>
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
      list.innerHTML = '<p>Your cart is empty. <a href="products.html">Browse bags</a></p>';
      return;
    }
    let low = 0, high = 0, unpriced = false;
    list.innerHTML = cart.map((i, n) => {
      const p = i.rate ? { ...product(i.id), price: [i.rate, i.rate] } : product(i.id);
      if (!p.price) unpriced = true; else { low += p.price[0] * i.qty; high += p.price[1] * i.qty; }
      return `<div class="row"><img src="images/${p.id}.svg" alt="">
        <div><strong>${p.name}</strong><br><span></span><br><small class="cart-print"></small><br>${priceText(p)}</div>
        <label>Qty<input type="number" min="1" value="${Number(i.qty)}" data-n="${n}"></label>
        <button type="button" class="btn ghost" data-remove="${n}">Remove</button></div>`;
    }).join("") + `<p class="price">${unpriced ? "Total: we will confirm on WhatsApp" : "Approx. total: " + range(Math.round(low), Math.round(high))}</p>`;
    list.querySelectorAll(".row span").forEach((s, n) => s.textContent = cart[n].colour + ", size " + cart[n].size);
    list.querySelectorAll(".cart-print").forEach((s, n) => {
      const item = cart[n], details = [];
      if (item.frontText) details.push("Front: " + item.frontText);
      if (item.backText) details.push("Back: " + item.backText);
      if (item.logoUploaded) details.push("Logo uploaded");
      if (item.notes) details.push("Notes: " + item.notes);
      s.textContent = details.join(" · "); s.hidden = !details.length;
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
  checkout.addEventListener("submit", e => {
    e.preventDefault();
    const d = new FormData(checkout);
    const lines = getCart().map((i, n) => {
      const details = [`${n + 1}. ${product(i.id).name} - ${i.colour}, ${i.size}, qty ${i.qty}`];
      if (i.frontText) details.push("   Front print: " + i.frontText);
      if (i.backText) details.push("   Back print: " + i.backText);
      if (i.logoUploaded) details.push("   Customer logo selected (attach separately)");
      if (i.printInk) details.push("   Print ink: " + i.printInk);
      if (i.printFont) details.push("   Font: " + i.printFont);
      if (i.logoSize) details.push("   Logo size: " + i.logoSize + "%");
      if (i.notes) details.push("   Notes: " + i.notes);
      return details.join("\n");
    });
    const text = `New order\n${lines.join("\n")}\n\nName: ${d.get("name")}\nMobile: ${d.get("mobile")}\nAddress: ${d.get("address")}\nText to print: ${d.get("print")}`;
    window.open(`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`, "_blank");
    document.getElementById("sent").textContent = "Press Send in WhatsApp to place the order.";
  });
  draw();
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
