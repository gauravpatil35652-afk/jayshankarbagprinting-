// Order tracking: asks the order API for one order. Order number and mobile must both match.
(function () {
  const form = document.getElementById("track"), note = document.getElementById("track-status"), out = document.getElementById("track-result");
  const base = String((window.JSBP_CONFIG || {}).apiBase || "").replace(/\/$/, "");
  const STEPS = ["Pending", "Confirmed", "Processing", "Dispatched", "Delivered"];
  const el = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  const sent = new URLSearchParams(location.search).get("order");
  if (sent) form.elements.order_number.value = sent;
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const button = form.querySelector("button"), d = new FormData(form);
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 70000);
    out.hidden = true; button.disabled = true;
    note.textContent = "Checking. This can take up to a minute…";
    try {
      const response = await fetch(base + "/api/orders/track", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: abort.signal,
        body: JSON.stringify({ order_number: String(d.get("order_number")).trim().toUpperCase(), customer_mobile: String(d.get("mobile")).trim() })
      });
      const result = await response.json();
      if (response.status === 404 || response.status === 400) { note.textContent = "No order found. Please check the order number and mobile number."; return; }
      if (!response.ok) throw new Error(result.error);
      const o = result.order, now = STEPS.indexOf(o.status);
      out.replaceChildren(el("h2", o.order_number));
      if (now < 0) out.append(el("p", o.status));
      else {
        const list = document.createElement("ol");
        list.className = "track-steps";
        STEPS.forEach((s, i) => {
          const li = el("li", s);
          if (i <= now) li.className = "done";
          if (i === now) li.setAttribute("aria-current", "step");
          list.append(li);
        });
        out.append(list);
      }
      const items = document.createElement("ul");
      (o.items || []).forEach(i => items.append(el("li", i.product_name + " · " + i.colour + " · " + i.size + " · " + i.quantity)));
      out.append(items, el("p", new Date(o.created_at).toLocaleDateString("en-IN")));
      out.hidden = false; note.textContent = "";
    } catch (error) {
      note.textContent = "Status could not be loaded. Please ask us on WhatsApp.";
    } finally { clearTimeout(timer); button.disabled = false; }
  });
})();
