// Rate calculator. Rates come from DCUT in store.js; other bags are priced on request.
(function () {
  const form = document.getElementById("calc"), f = form.elements;
  const total = document.getElementById("calc-total"), rateText = document.getElementById("calc-rate"), wa = document.getElementById("calc-wa");
  const money = n => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  f.type.innerHTML = PRODUCTS.map(p => `<option value="${p.id}">${p.name}</option>`).join("");
  f.size.innerHTML = DCUT.map(([s]) => `<option value="${s}">${s.replace("x", " × ")} inch</option>`).join("");
  f.size.value = "12x16";
  const rate = () => f.type.value === "d-cut" ? DCUT.find(([s]) => s === f.size.value)[1] : null;
  function draw() {
    const qty = Math.floor(Number(f.qty.value)) || 0, r = rate();
    document.getElementById("calc-status").textContent = "";
    total.textContent = r && qty > 0 ? "Approx. total: " + money(r * qty) : "Price on request";
    rateText.textContent = r ? "Approx. " + money(r) + " / bag" : "";
    wa.href = "https://wa.me/" + BUSINESS.whatsapp + "?text=" + encodeURIComponent(
      `Rate request\nBag: ${product(f.type.value).name}\nSize: ${f.size.value} inch\nQuantity: ${qty}` + (r ? `\nWebsite estimate: ${money(r * qty)}` : ""));
  }
  form.addEventListener("input", draw);
  form.addEventListener("submit", e => {
    e.preventDefault();
    const cart = getCart(), r = rate();
    cart.push({ id: f.type.value, colour: "White", size: f.size.value, qty: Number(f.qty.value), ...(r ? { rate: r } : {}) });
    setCart(cart);
    document.getElementById("calc-status").innerHTML = 'Added. <a href="cart.html">View cart</a>';
  });
  draw();
})();
