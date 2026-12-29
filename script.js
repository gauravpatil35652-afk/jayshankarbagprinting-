// EDIT YOUR DETAILS HERE (used on every page)
const BUSINESS = {
  whatsapp: "918010096795",   // country code + number, digits only, e.g. 91XXXXXXXXXX
  phone: "+91 80100 96795",
  address: "G-16, MIDC, Ahilyanagar",
  hours: "Open 24 hours"
};

document.querySelectorAll("[data-info]").forEach(el => {
  const value = BUSINESS[el.dataset.info];
  el.textContent = value;
  if (el.dataset.link === "tel" && !value.startsWith("[")) el.href = "tel:" + value.replace(/\s/g, "");
});

const menu = document.getElementById("menu");
menu.addEventListener("click", () => {
  const open = document.getElementById("nav").classList.toggle("open");
  menu.setAttribute("aria-expanded", open);
});

const form = document.getElementById("quote");
if (form) {
  const bag = new URLSearchParams(location.search).get("bag");
  if (bag) form.elements.bag.value = bag;
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (!BUSINESS.whatsapp) {
      document.getElementById("status").textContent = "WhatsApp number has not been added yet.";
      return;
    }
    const d = new FormData(form);
    const text = `Quote request\nName: ${d.get("name")}\nBag: ${d.get("bag")}\nSize: ${d.get("size")}\nQuantity: ${d.get("qty")}\nNotes: ${d.get("notes")}`;
    window.open(`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`, "_blank");
  });
}
