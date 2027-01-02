import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.SITE_URL || "https://jayshankarbags.github.io/";
const pages = ["", "products.html", "catalogue.html", "product.html", "cart.html", "contact.html", "printing.html", "about.html", "calculator.html", "track.html", "bag-viewer.html", "menu.html", "account.html", "privacy.html"];
const viewports = [
  { name: "desktop", width: 1440, height: 900, isMobile: false, hasTouch: false },
  { name: "mobile", width: 384, height: 854, isMobile: true, hasTouch: true }
];
await mkdir("site-screenshots", { recursive: true });
const browser = await chromium.launch({ headless: true });
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const url = path => new URL(path, base).href;

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.isMobile ? 3 : 1,
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch
    });
    for (const path of pages) {
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", error => pageErrors.push(error.message));
      const response = await page.goto(url(path), { waitUntil: "networkidle", timeout: 60000 });
      check(!!response && response.ok(), `${viewport.name} ${path || "index.html"}: HTTP ${response?.status() ?? "no response"}`);
      await page.waitForTimeout(350);
      const dimensions = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        title: document.title
      }));
      check(dimensions.scrollWidth <= dimensions.width + 2,
        `${viewport.name} ${path || "index.html"}: horizontal overflow ${dimensions.scrollWidth}px > ${dimensions.width}px`);
      check(!!dimensions.title, `${viewport.name} ${path || "index.html"}: missing page title`);
      if (viewport.isMobile) {
        const tabs = page.locator(".tabs a");
        check(await tabs.count() === 5 && await tabs.last().isVisible(), `${path || "index.html"}: bottom tabs missing`);
        check(await page.locator(".app-search input").isVisible(), `${path || "index.html"}: search missing`);
      }
      if (path === "menu.html") {
        await page.locator('#menu-rail a[href="#business"]').click();
        check(await page.locator("#business").isVisible() && !await page.locator("#top").isVisible(), "Menu: tapping a group did not show it");
      }
      if (path === "product.html") {
        check(await page.locator("#stage").count() === 1, "product.html: Bag Studio preview missing");
        check(await page.locator("#detail-form").count() === 1, "product.html: product detail form missing");
      }
      if (path === "products.html") {
        const card = page.locator("#store .bag-item-card").first();
        check(await card.locator(".bag-preview-photo").count() === 1, "Shop: bag preview missing");
        const before = await card.locator(".bag-preview-photo").getAttribute("alt");
        await card.locator("details.buy summary").click();
        await card.locator('select[name="colour"]').selectOption("Brown");
        const afterColour = await card.locator(".bag-preview-photo").getAttribute("alt");
        check(afterColour?.includes("Brown") && before !== afterColour, "Shop: colour did not update bag preview");
        const sizeInput = card.locator('input[name="size"]');
        if (await sizeInput.count()) {
          await sizeInput.fill("16x20");
          check((await card.locator(".bag-preview-photo").getAttribute("alt"))?.includes("16x20"),
            "Shop: size did not update bag preview");
        }
      }
      if (path === "catalogue.html") {
        check(await page.locator("#lc-stage").count() === 1, "Catalogue: 3D preview stage missing");
        const boxCard = page.locator("#gallery3d .lc-3d-card", { hasText: "Box" }).first();
        if (await boxCard.count()) {
          await boxCard.locator("button").click();
          check(await page.locator("#bagStyle").inputValue() === "box", "Catalogue: Customise did not select the bag style");
          await page.locator("#bagStyle").selectOption("d-cut");
        }
        check(await page.locator("#bagStyle option").count() === 6, "Catalogue: bag style options missing");
        check(await page.locator("#bagColour option").count() >= 8, "Catalogue: colour options missing");
        check(await page.locator("#bagSize option").count() >= 6, "Catalogue: size options missing");
        check(await page.locator("#bagQty").inputValue() === "1000", "Catalogue: default quantity missing");
        await page.locator("#bagSize").selectOption({label:"14 × 19 inch"});
        check((await page.locator("#configSummary").innerText()).includes("14 × 19"), "Catalogue: size selection did not update summary");
        await page.locator("#bagGsm").selectOption({label:"70 GSM"});
        check((await page.locator("#configSummary").innerText()).includes("70 GSM"), "Catalogue: GSM selection did not update summary");
        await page.locator("#brandText").fill("TEST BRAND");
        await page.locator("#rotateSlider").fill("90");
        check((await page.locator("#rotateValue").innerText()).includes("90"), "Catalogue: rotation slider did not update");
        await page.locator("#turnBack").click();
        check((await page.locator("#viewLabel").innerText()).includes("BACK"), "Catalogue: back view did not activate");
        await page.locator("#resetView").click();
        check((await page.locator("#viewLabel").innerText()).includes("FRONT"), "Catalogue: reset view did not restore front");
      }
      if (pageErrors.length) failures.push(`${viewport.name} ${path || "index.html"}: JS errors: ${pageErrors.join(" | ")}`);
      if (["", "products.html", "catalogue.html", "product.html"].includes(path)) {
        const shotName = (path || "home").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
        await page.screenshot({ path: `site-screenshots/${viewport.name}-${shotName}.png`, fullPage: true });
      }
      console.log(`PASS layout: ${viewport.name} ${path || "index.html"}`);
      await page.close();
    }
    await context.close();
  }

  // End-to-end luxury catalogue quote hand-off includes all chosen specifications.
  // the first visit opens in the language of the browser, English when the site does not speak it
  for (const [locale, want] of [["mr-IN", "mr"], ["hi-IN", "hi"], ["en-IN", "en"], ["ta-IN", "en"]]) {
    const visitor = await browser.newContext({ locale }), first = await visitor.newPage();
    await first.goto(url("contact.html"), { waitUntil: "domcontentloaded" });
    check(await first.evaluate(() => document.documentElement.lang) === want, `Language: a ${locale} browser did not open in ${want}`);
    await visitor.close();
  }
  const catalogueContext = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const catalogue = await catalogueContext.newPage();
  await catalogue.goto(url("catalogue.html"), { waitUntil: "networkidle" });
  await catalogue.locator("#bagStyle").selectOption("loop");
  await catalogue.locator("#bagSize").selectOption({label:"16 × 21 inch"});
  await catalogue.locator("#bagGsm").selectOption({label:"80 GSM / Custom"});
  await catalogue.locator("#bagColour").selectOption("#20252b");
  await catalogue.locator("#printStyle").selectOption({label:"Multi Colour"});
  await catalogue.locator("#brandText").fill("TEST BRAND");
  await catalogue.locator("#bagQty").fill("2500");
  await catalogue.evaluate(() => { window.__testOpenedUrls = []; window.open = url => { window.__testOpenedUrls.push(String(url)); return null; }; });
  await catalogue.locator("#quoteNow").click();
  const quoteUrl = await catalogue.evaluate(() => window.__testOpenedUrls[0] || "");
  check(quoteUrl.startsWith("https://wa.me/"), "Catalogue: quote button did not open WhatsApp");
  const decodedQuote = decodeURIComponent(quoteUrl);
  check(decodedQuote.includes("2500") && decodedQuote.includes("TEST BRAND") && decodedQuote.includes("Multi Colour"),
    "Catalogue: selected quantity, brand or print type missing from WhatsApp quote");
  await catalogueContext.close();

  // Bag Studio: preview, reset, quantity preset, invalid PIN validation and add-to-cart.
  const studioContext = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const studio = await studioContext.newPage();
  await studio.goto(url("product.html?id=d-cut"), { waitUntil: "networkidle" });
  await studio.waitForTimeout(700);
  check(await studio.locator("#stage canvas, #stage svg").count() > 0, "Bag Studio: neither 3D canvas nor SVG fallback rendered");
  const customizer = studio.locator(".pd-customizer-open");
  if (await customizer.isVisible()) await customizer.click();
  await studio.locator("#brand-text").fill("TEST BRAND");
  check(await studio.locator("#front-count").innerText() === "10", "Bag Studio: front character counter did not update");
  await studio.locator("#auto-designs button").nth(5).waitFor({ timeout: 15000 });
  await studio.locator("#auto-designs button").nth(1).click();
  check(await studio.locator("#auto-designs button").nth(1).getAttribute("aria-pressed") === "true", "Auto design: tapping a design did not select it");
  check((await studio.evaluate(() => window.bagDesignNote())).startsWith("Design: "), "Auto design: design is not described for the order");
  await studio.locator("#reset-design").click();
  check(await studio.locator("#brand-text").inputValue() === "", "Bag Studio: reset did not clear front text");
  await studio.locator("#size-chips button", { hasText: "12 × 16" }).click();
  check((await studio.locator('#detail-form input[name="size"]').inputValue()).includes("12"), "Bag Studio: size button did not fill in the size");
  check((await studio.locator("#pd-rate").innerText()).includes("4.60"), "Bag Studio: rate for the chosen size is missing");
  check((await studio.locator("#pd-total").innerText()).includes("4,600"), "Bag Studio: total for 1000 bags is wrong");
  await studio.locator('.qty [data-step="100"]').click();
  check(await studio.locator('#detail-form input[name="qty"]').inputValue() === "1100", "Bag Studio: plus button did not add 100 bags");
  await studio.locator("#pincode").fill("123");
  await studio.locator("#check-pincode").click();
  check((await studio.locator("#delivery-status").innerText()).includes("6-digit"), "PIN check: invalid PIN was not rejected");
  await studio.locator('#detail-form input[name="qty"]').fill("500");
  await studio.locator('#detail-form input[name="size"]').fill("12 x 16");
  await studio.locator("#detail-form button[type=submit]").click();
  const studioCart = await studio.evaluate(() => JSON.parse(localStorage.getItem("jsbp-cart") || "[]"));
  check(studioCart.length === 1 && studioCart[0].qty === 500 && studioCart[0].size === "12 x 16" && studioCart[0].rate === await studio.evaluate(() => SITE.rate("d-cut", "12x16", 500)),
    "Bag Studio: add-to-cart did not save the configured item");
  await studioContext.close();

  // Phone search in Marathi, a saved design and ordering again.
  const appContext = await browser.newContext({ viewport: { width: 384, height: 854 }, isMobile: true, hasTouch: true });
  const app = await appContext.newPage();
  await app.goto(url("index.html"), { waitUntil: "networkidle" });
  await app.locator(".app-search input").fill("किराणा");
  await app.locator(".app-search input").press("Enter");
  await app.waitForURL(/products\.html\?q=/);
  await app.locator("#store .item").first().waitFor();
  check(await app.locator('#store .item[data-id="side-gusset"]').count() === 1 && await app.locator('#store .item[data-id="d-cut"]').count() === 0, "Search: grocery bags not found in Marathi");
  await app.goto(url("product.html?id=d-cut#customizer"), { waitUntil: "networkidle" });
  await app.locator("#brand-text").fill("TEST BRAND");
  await app.locator("#auto-designs button").nth(1).click();
  await app.locator("#save-design").click();
  await app.evaluate(() => localStorage.setItem("jsbp-my-orders", JSON.stringify([{ id: "JSBP-TEST", mobile: "9000000000", date: "2026-01-01", saved: true, items: [{ id: "d-cut", colour: "Red", size: "12 x 16", qty: 500, rate: 1 }] }])));
  await app.goto(url("account.html"), { waitUntil: "networkidle" });
  await app.locator("#acc-designs .acc-tile a").click();
  await app.waitForFunction(() => window.bagDesign?.()?.name === "TEST BRAND", null, { timeout: 15000 });
  await app.goto(url("account.html"), { waitUntil: "networkidle" });
  await app.locator("#acc-orders button").first().click();
  await app.waitForURL(/cart\.html/);
  check(await app.evaluate(() => { const c = JSON.parse(localStorage.getItem("jsbp-cart")); return c.length === 1 && c[0].qty === 500 && c[0].rate === SITE.rate("d-cut", "12x16", 500); }), "Order again: bag or current rate missing in cart");
  await appContext.close();

  // Shop search and contact form WhatsApp hand-off.
  const shopContext = await browser.newContext();
  const shop = await shopContext.newPage();
  await shop.goto(url("products.html"), { waitUntil: "networkidle" });
  await shop.locator(".app-search input").fill("D-Cut");
  check(await shop.locator("#store .item").count() > 0, "Shop: D-Cut search returned no products");
  for (const target of ["h3 a", ".bag-pic"]) {
    await shop.locator("#store .item").first().locator(target).click({ timeout: 8000 });
    await shop.waitForURL(/product\.html\?id=d-cut.*size=8x10/, { timeout: 8000 });
    await shop.goto(url("products.html"), { waitUntil: "networkidle" });
  }
  await shop.locator(".app-search input").fill("no-such-bag");
  check(await shop.locator("#none").isVisible(), "Shop: empty search state did not appear");
  await shop.locator(".app-search input").fill("लाल");
  check(await shop.locator('#store a[href*="colour=Red"]').count() > 0, "Shop: colour search in Marathi found nothing");
  await shop.locator(".app-search input").fill("pincode");
  check(await shop.locator("#shop-pincode").isVisible() && await shop.locator("#store .item").count() > 0, "Shop: searching pincode did not show the PIN check");
  // a business button must land on its bags, not on the banner
  await shop.goto(url("index.html"), { waitUntil: "networkidle" });
  await shop.locator('.cats a[href*="biz=medical"]').first().click();
  await shop.waitForURL(/biz=medical/);
  await shop.waitForTimeout(500);
  check(await shop.locator("#store .item").first().evaluate(e => e.getBoundingClientRect().top < innerHeight * .75), "Shop: bags are below the screen after a category button");
  await shop.goto(url("index.html"), { waitUntil: "networkidle" });
  await shop.locator("select.lang").selectOption("mr");
  check(/[\u0900-\u097F]/.test(await shop.locator(".faq-section h2").innerText()), "Language: FAQ is not shown in Marathi");
  await shop.locator("select.lang").selectOption("en");
  // the print must cover the whole side of the bag in every sharpness: once it filled only a quarter
  const bare = await shop.evaluate(async () => {
    const { faceCanvas } = await import("./bag-models.js?v=" + Date.now()), wrong = [];
    for (const style of ["d-cut", "loop", "box", "side-gusset", "drawstring"]) for (const res of [512, 640, 1024]) {
      const c = faceCanvas(style, "#1c3f94", { shop: true, res }), x = c.getContext("2d", { willReadFrequently: true });
      for (const [u, v] of [[.03, .97], [.97, .97], [.97, .5], [.5, .9]]) if (x.getImageData(Math.floor(c.width * u), Math.floor(c.height * v), 1, 1).data[3] < 250) { wrong.push(style + " " + res); break; }
    }
    return wrong;
  });
  check(!bare.length, "3D bag: the print does not cover the bag: " + bare.join(", "));

  await shop.goto(url("contact.html"), { waitUntil: "networkidle" });
  await shop.locator("#contact-pincode").fill("123");
  await shop.locator("#contact-pin button").click();
  check((await shop.locator("#contact-pin p").innerText()).includes("6-digit"), "Contact: PIN check did not answer");
  await shop.locator('#quote input[name="name"]').fill("Browser Test");
  await shop.locator('#quote input[name="qty"]').fill("100");
  await shop.evaluate(() => { window.__testOpenedUrls = []; window.open = url => { window.__testOpenedUrls.push(String(url)); return null; }; });
  await shop.locator("#quote button.btn").click();
  const opened = await shop.evaluate(() => window.__testOpenedUrls);
  check(opened.length === 1 && opened[0].startsWith("https://wa.me/"), "Contact form: submit did not create a WhatsApp enquiry link");
  await shopContext.close();
} catch (error) {
  failures.push("Unexpected test exception: " + (error?.stack || error));
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("\\nSYSTEM TEST FAILURES\\n" + failures.join("\\n"));
  process.exit(1);
}
console.log("\\nAll responsive layout and key customer-flow tests passed.");
