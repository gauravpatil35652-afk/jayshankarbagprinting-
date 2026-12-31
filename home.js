"use strict";
// Home page tiles: the D-Cut rate list and the bag that shows the shop name you type.
SITE.onChange(() => {
  const bag = SITE.product("d-cut"), sizes = SITE.shopSizes(bag), list = document.getElementById("home-rates");
  list.closest(".tile").hidden = !sizes.length;
  list.replaceChildren(...sizes.map(s => {
    const row = document.createElement("li"), link = document.createElement("a"), size = document.createElement("span"), rate = document.createElement("b");
    link.href = "product.html?id=d-cut&size=" + s.size;
    size.textContent = SITE.niceSize(s.size);
    rate.textContent = SITE.money(SITE.tierRate(s));
    link.append(size, rate); row.append(link);
    return row;
  }));
});
{
  const text = document.getElementById("try-text"), print = document.querySelector(".try-print"), own = print.querySelector(".try-own");
  // the name is shown from an attribute, so the page translation never changes it
  let wait = 0;
  window.jsbpShopName = "";
  const draw = () => {
    const name = text.value.trim();
    own.dataset.name = name;
    // the 3D bags on this page get the name too, after a short pause in typing (photo-studio.js)
    if (name !== window.jsbpShopName) {
      window.jsbpShopName = name;
      clearTimeout(wait);
      wait = setTimeout(() => dispatchEvent(new Event("jsbp-shop-name")), 450);
    }
    print.classList.toggle("named", !!name);
    // the largest letters that fit; a very long word is broken instead of getting too small to read
    const over = () => print.scrollWidth > print.clientWidth || print.scrollHeight > print.clientHeight;
    for (const long of [false, true]) {
      print.classList.toggle("long", long);
      let size = print.clientWidth * (long ? .16 : .3);
      const fit = () => print.style.setProperty("--size", size + "px");
      for (fit(); size > 12 && over(); fit()) size *= .93;
      if (!over()) break;
    }
  };
  // bag colours: the tile, the bag and the print follow the chosen one
  const tile = document.querySelector(".t-try"), box = document.getElementById("try-colours");
  let colour = "";
  const paint = () => {
    const hex = SITE.colours.find(c => c.name === colour)?.hex || "#f3eee4", n = parseInt(hex.slice(1), 16);
    const light = (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150;
    tile.style.setProperty("--cloth", hex);
    tile.style.setProperty("--print", light ? "#8a1216" : "#fffaf0");
    tile.style.setProperty("--wall", SITE.light(hex) ? "#0d5c3a" : "color-mix(in srgb," + hex + " 52%,#10140f)");
  };
  SITE.onChange(() => {
    const likes = ["Milky White", "Red", "Yellow", "Blue", "Green", "Purple"], known = SITE.colours.filter(c => likes.includes(c.name)).sort((a, b) => likes.indexOf(a.name) - likes.indexOf(b.name));
    const list = known.length > 2 ? known : SITE.colours.slice(0, 6);
    if (!list.some(c => c.name === colour)) colour = list[0]?.name || "";
    box.hidden = list.length < 2;
    box.replaceChildren(box.firstElementChild, ...list.map(c => {
      const pick = document.createElement("input");
      Object.assign(pick, { type: "radio", name: "try-colour", value: c.name, checked: c.name === colour });
      pick.setAttribute("aria-label", c.name); pick.style.setProperty("--c", c.hex);
      return pick;
    }));
    paint();
  });
  box.addEventListener("change", event => { colour = event.target.value; paint(); });
  text.addEventListener("input", draw);
  new ResizeObserver(draw).observe(print);
  new MutationObserver(draw).observe(print.querySelector(".try-sample"), { childList: true, characterData: true, subtree: true });
  document.fonts?.ready.then(draw);
  document.getElementById("try-name").addEventListener("submit", event => {
    event.preventDefault();
    try { sessionStorage.setItem("jsbp-try-name", text.value.trim()); } catch (error) {}
    location.href = "product.html?id=d-cut" + (colour ? "&colour=" + encodeURIComponent(colour) : "") + "#customizer";
  });
}
