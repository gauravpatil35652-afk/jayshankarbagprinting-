// Shop listing: cards, filters and sorting. Uses PRODUCTS, COLOURS, getCart, setCart from shop.js
const BUSINESSES = { textile: "Cloth & garment", sweets: "Sweets & bakery", grocery: "Grocery", medical: "Medical", food: "Hotel & restaurant", events: "Wedding & events" };
const USES = { "d-cut": ["textile","medical","events","sweets"], "u-cut": ["grocery","sweets","food"], "loop-handle": ["textile","events"], "box": ["sweets","events","food"], "side-gusset": ["grocery","food","textile"], "drawstring": ["events","textile"] };
// D-Cut rate per size (same as the catalogue)
const DCUT = [["8x10",3],["9x12",3.25],["10x14",3.5],["12x16",4.6],["14x19",6.3],["16x21",8.9]];

const ITEMS = [];
PRODUCTS.forEach(p => {
  if (p.id === "d-cut") DCUT.forEach(([size, rate]) => ITEMS.push({ ...p, size, price: [rate, rate], rate }));
  else ITEMS.push({ ...p, size: "" });
});

function itemCard(item) {
  const i = ITEMS.indexOf(item);
  const size = item.size
    ? `<p class="dim">${item.size.replace("x", " × ")} inch</p>`
    : `<label>Size (inch)<input name="size" placeholder="e.g. 12x16" required></label>`;
  return `<article class="item">
    <a class="pic" href="product.html?id=${item.id}"><img src="images/${item.id}.svg" alt="${item.name}"></a>
    <h3>${item.name}</h3>
    <p class="price">${priceText(item)}</p>
    <form data-i="${i}">${size}
      <label>Colour<select name="colour">${options(COLOURS)}</select></label>
      <label>Quantity<input name="qty" type="number" min="1" value="1000" required></label>
      <button class="btn">Add to cart</button>
      <p class="added" role="status"></p>
    </form></article>`;
}

document.addEventListener("submit", e => {
  const f = e.target;
  if (f.dataset.i === undefined) return;
  e.preventDefault();
  const item = ITEMS[f.dataset.i], cart = getCart();
  cart.push({ id: item.id, colour: f.elements.colour.value, size: item.size || f.elements.size.value.trim(), qty: Number(f.elements.qty.value), ...(item.rate ? { rate: item.rate } : {}) });
  setCart(cart);
  f.querySelector(".added").innerHTML = 'Added. <a href="cart.html">View cart</a>';
});

// home page rows
const dcutRow = document.getElementById("row-dcut");
if (dcutRow) dcutRow.innerHTML = ITEMS.filter(i => i.id === "d-cut").map(itemCard).join("");
const cheapRow = document.getElementById("row-cheap");
if (cheapRow) cheapRow.innerHTML = ITEMS.filter(i => i.price).sort((a, b) => a.price[0] - b.price[0]).slice(0, 4).map(itemCard).join("");

// home page banner
const slides = document.querySelectorAll(".slide");
if (slides.length) {
  const dots = document.querySelectorAll(".dots button");
  let now = 0;
  const show = n => {
    now = n;
    slides.forEach((s, i) => s.hidden = i !== n);
    dots.forEach((d, i) => d.setAttribute("aria-pressed", i === n));
  };
  dots.forEach((d, i) => d.addEventListener("click", () => { show(i); clearInterval(timer); }));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timer = still ? 0 : setInterval(() => show((now + 1) % slides.length), 5000);
  show(0);
}

// shop page filters
const store = document.getElementById("store");
if (store) {
  const filters = document.getElementById("filters");
  const box = (name, value, label) => `<label class="check"><input type="checkbox" name="${name}" value="${value}"><span>${label}</span></label>`;
  document.getElementById("f-type").innerHTML = PRODUCTS.map(p => box("type", p.id, p.name)).join("");
  document.getElementById("f-biz").innerHTML = Object.entries(BUSINESSES).map(([k, v]) => box("biz", k, v)).join("");
  document.getElementById("f-size").innerHTML = DCUT.map(([s]) => box("size", s, s.replace("x", " × ") + " inch")).join("");
  const params = new URLSearchParams(location.search);
  ["type", "biz"].forEach(name => {
    const el = filters.querySelector(`[name="${name}"][value="${CSS.escape(params.get(name) || "")}"]`);
    if (el) el.checked = true;
  });
  const draw = () => {
    const d = new FormData(filters);
    const type = d.getAll("type"), biz = d.getAll("biz"), size = d.getAll("size");
    const q = d.get("q").trim().toLowerCase(), max = Number(d.get("max")), sort = d.get("sort");
    const list = ITEMS.filter(i =>
      (!type.length || type.includes(i.id)) &&
      (!biz.length || biz.some(b => USES[i.id].includes(b))) &&
      (!size.length || size.includes(i.size)) &&
      (!max || (i.price && i.price[0] <= max)) &&
      (!q || (i.name + " " + i.desc + " " + i.size).toLowerCase().includes(q)));
    const low = i => i.price ? i.price[0] : Infinity;
    if (sort === "low") list.sort((a, b) => low(a) - low(b));
    if (sort === "high") list.sort((a, b) => (b.price ? b.price[0] : -1) - (a.price ? a.price[0] : -1));
    store.innerHTML = list.map(itemCard).join("");
    document.getElementById("found").textContent = list.length;
    document.getElementById("none").hidden = list.length > 0;
  };
  filters.addEventListener("input", draw);
  const externalSearch = document.getElementById("shop-search");
  if (externalSearch) externalSearch.addEventListener("input", draw);
  filters.addEventListener("submit", e => e.preventDefault());
  filters.addEventListener("reset", () => setTimeout(draw));
  draw();
}
