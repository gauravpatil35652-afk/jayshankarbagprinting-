// Rate calculator. Rates come from the admin page (content.js); a bag without a rate is priced on request.
(function () {
  const form = document.getElementById("calc"), f = form.elements;
  const total = document.getElementById("calc-total"), rateText = document.getElementById("calc-rate"), wa = document.getElementById("calc-wa");
  const money = n => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const rate = () => SITE.rate(f.type.value, f.size.value);
  // a bag with its own rates shows its own sizes; other bags show the common sizes
  function fillSizes() {
    const own = SITE.shopSizes(product(f.type.value)), sizes = own.length ? own : SITE.shopSizes(SITE_DEFAULTS.products[0]), before = f.size.value || "12x16";
    f.size.innerHTML = sizes.map(s => `<option value="${s.size}">${SITE.niceSize(s.size)}</option>`).join("");
    f.size.value = sizes.some(s => s.size === before) ? before : sizes[0].size;
  }
  function draw() {
    const qty = Math.floor(Number(f.qty.value)) || 0, r = rate();
    document.getElementById("calc-status").textContent = "";
    total.textContent = r && qty > 0 ? "Approx. total: " + money(r * qty) : "Price on request";
    rateText.textContent = r ? "Approx. " + money(r) + " / bag" : "";
    wa.href = "https://wa.me/" + BUSINESS.whatsapp + "?text=" + encodeURIComponent(
      `Rate request\nBag: ${product(f.type.value).name}\nSize: ${f.size.value} inch\nQuantity: ${qty}` + (r ? `\nWebsite estimate: ${money(r * qty)}` : ""));
  }
  f.type.addEventListener("change", () => { fillSizes(); draw(); });
  form.addEventListener("input", draw);
  form.addEventListener("submit", e => {
    e.preventDefault();
    const cart = getCart(), r = rate();
    cart.push({ id: f.type.value, colour: (SITE.colours.find(c => c.name === "White") || SITE.colours[0]).name, size: f.size.value, qty: Number(f.qty.value), ...(r ? { rate: r } : {}) });
    setCart(cart);
    document.getElementById("calc-status").innerHTML = 'Added. <a href="cart.html">View cart</a>';
  });
  SITE.onChange(() => {
    f.type.innerHTML = PRODUCTS.map(p => `<option value="${p.id}">${SITE.esc(p.name)}</option>`).join("");
    fillSizes(); draw();
  });
})();
