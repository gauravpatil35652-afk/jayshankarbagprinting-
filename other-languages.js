// Every other language in the world: the browser itself translates the site's own English texts, on the visitor's device.
// extras.js loads this file only when the browser can do it (Chrome's Translator) or when the visitor chose such a language before.
// Names, addresses and other things people type are never translated, and orders still reach the shop in English.
"use strict";
(() => {
  const KEY = "jsbp-other-lang", NO = "jsbp-lang-no", store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} return null; };
  const code = l => { l = String(l).toLowerCase(); if (/^zh-(tw|hk|mo|hant)/.test(l)) return "zh-Hant"; l = l.split("-")[0]; return { nb: "no", nn: "no", iw: "he", in: "id", tl: "fil" }[l] || l; };
  const own = c => { try { const n = new Intl.DisplayNames([c], { type: "language" }).of(c); return n.charAt(0).toLocaleUpperCase(c) + n.slice(1); } catch (e) { return c; } };
  const can = async c => { try { return "Translator" in self ? await Translator.availability({ sourceLanguage: "en", targetLanguage: c }) : "unavailable"; } catch (e) { return "unavailable"; } };
  const saved = store("jsbp-lang") ? null : store(KEY), wanted = [...new Set((navigator.languages || [navigator.language]).map(code))].filter(c => !["en", "mr", "hi"].includes(c)).slice(0, 4);
  let words = {}, now = "", machine = null, queue = new Set(), busy = false, bar = null;

  const option = c => { if (![...lang.options].some(o => o.value === c)) lang.add(new Option(own(c), c)); };
  function look(key) { // the text in the chosen language, or nothing until it is ready
    if (words[key]) return words[key];
    if (!/\p{L}{2}/u.test(key)) return "";
    queue.add(key); if (machine) work(); return "";
  }
  function show(c) {
    now = c; words = {}; queue = new Set(); try { words = JSON.parse(store("jsbp-words-" + c)) || {}; } catch (e) {}
    option(c); lang.value = c; LANG = "en"; OTHER = look; document.documentElement.lang = c; apply(document.body);
  }
  async function work() {
    if (busy) return; busy = true; const mine = now; let done = 0;
    const put = () => { store("jsbp-words-" + mine, JSON.stringify(words)); apply(document.body); };
    while (queue.size && machine && now === mine) {
      const key = queue.values().next().value;
      try { const sign = key.match(/^[^\p{L}\p{N}₹]*/u)[0], out = await machine.translate(key.slice(sign.length)); if (now !== mine) break; words[key] = out ? sign + out : key; } catch (e) { queue.delete(key); continue; }
      queue.delete(key); if (++done % 15 === 0) put();
    }
    busy = false;
    if (now !== mine) { if (queue.size && machine) work(); return; }
    if (done) { put(); document.dispatchEvent(new Event("words:ready")); if (queue.size) work(); }
  }
  async function start(c, told = () => {}) {
    machine?.destroy?.(); machine = null;
    const made = await Translator.create({ sourceLanguage: "en", targetLanguage: c, monitor: m => m.addEventListener("downloadprogress", e => told(Math.round(e.loaded * 100) + "%")) });
    if (now !== c) show(c);
    machine = made; work();
  }
  function offer(c, auto) { // one line above the page, in the visitor's own language
    if (bar || (!auto && store(NO) === c)) return;
    bar = document.createElement("div"); bar.className = "lang-offer"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Language");
    const go = document.createElement("button"), close = document.createElement("button"); go.type = close.type = "button"; go.lang = c; go.dataset.own = ""; go.textContent = "🌐 " + own(c); close.textContent = "×"; close.setAttribute("aria-label", "Close");
    const end = () => { bar?.remove(); bar = null; };
    go.addEventListener("click", async () => {
      go.disabled = true;
      try { await start(c, text => { go.textContent = "🌐 " + own(c) + " " + text; }); store("jsbp-lang", null); store(KEY, c); store(NO, null); end(); }
      catch (e) { go.disabled = false; go.textContent = "🌐 " + own(c); if (await can(c) === "unavailable") end(); }
    });
    close.addEventListener("click", () => { store(NO, c); end(); });
    bar.append(go, close); document.body.prepend(bar);
  }
  lang.addEventListener("change", async () => {
    const c = lang.value;
    if (["en", "mr", "hi"].includes(c)) { now = ""; machine?.destroy?.(); machine = null; store(KEY, null); return; }
    store("jsbp-lang", null); store(KEY, c); show(c);
    try { await start(c); } catch (e) { offer(c, true); }
  });
  (async () => {
    if (saved) {
      show(saved);
      // texts kept from earlier visits are already on the page; the rest needs the browser
      if (queue.size || "Translator" in self) try { if (await can(saved) === "available") await start(saved); else if (queue.size && await can(saved) !== "unavailable") offer(saved, true); } catch (e) { if (queue.size) offer(saved, true); }
      return;
    }
    const first = code((navigator.languages || [navigator.language])[0]);
    for (const c of wanted) {
      const state = await can(c); if (state === "unavailable") continue;
      option(c);
      if (c !== first || store("jsbp-lang")) continue;
      try { if (state !== "available") throw 0; await start(c); } catch (e) { offer(c); }
    }
  })();
})();
