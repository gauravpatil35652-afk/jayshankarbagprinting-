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
  const draw = () => {
    const name = text.value.trim();
    own.dataset.name = name;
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
  text.addEventListener("input", draw);
  new ResizeObserver(draw).observe(print);
  new MutationObserver(draw).observe(print.querySelector(".try-sample"), { childList: true, characterData: true, subtree: true });
  document.fonts?.ready.then(draw);
  document.getElementById("try-name").addEventListener("submit", event => {
    event.preventDefault();
    try { sessionStorage.setItem("jsbp-try-name", text.value.trim()); } catch (error) {}
    location.href = "product.html?id=d-cut#customizer";
  });
}
