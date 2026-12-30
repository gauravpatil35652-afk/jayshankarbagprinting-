import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.SITE_URL || "https://gauravpatil35652-afk.github.io/jayshankarbagprinting-/";
const pages = ["", "products.html", "catalogue.html", "product.html", "cart.html", "contact.html", "printing.html", "about.html"];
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
        const menu = page.locator("#menu");
        if (await menu.count()) {
          await menu.click();
          check(await menu.getAttribute("aria-expanded") === "true", `${path || "index.html"}: mobile menu did not open`);
          await menu.click();
          check(await menu.getAttribute("aria-expanded") === "false", `${path || "index.html"}: mobile menu did not close`);
        }
      }
      if (path === "product.html") {
        check(await page.locator("#stage").count() === 1, "product.html: Bag Studio preview missing");
        check(await page.locator("#detail-form").count() === 1, "product.html: product detail form missing");
      }
      if (path === "products.html") {
        const card = page.locator("#store .bag-item-card").first();
        check(await card.locator(".bag-preview-svg").count() === 1, "Shop: bag preview missing");
        const before = await card.locator(".bag-preview-svg").getAttribute("aria-label");
        await card.locator('select[name="colour"]').selectOption("Brown");
        const afterColour = await card.locator(".bag-preview-svg").getAttribute("aria-label");
        check(afterColour?.includes("Brown") && before !== afterColour, "Shop: colour did not update bag preview");
        const sizeInput = card.locator('input[name="size"]');
        if (await sizeInput.count()) {
          await sizeInput.fill("16x20");
          check((await card.locator(".bag-preview-svg").getAttribute("aria-label"))?.includes("16x20"),
            "Shop: size did not update bag preview");
        }
      }
      if (path === "catalogue.html") {
        const options = page.locator(".dcut-colour-options");
        check(await options.count() === 6, "catalogue.html: expected six D-Cut colour selectors");
        if (await options.count()) {
          const multi = options.first().locator('[data-mode="multi"]');
          await multi.click();
          check(await multi.getAttribute("aria-pressed") === "true", "catalogue.html: Multi Colour selection did not activate");
          const single = options.first().locator('[data-mode="single"]');
          await single.click();
          check(await single.getAttribute("aria-pressed") === "true", "catalogue.html: Single Colour selection did not reactivate");
        }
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

  // End-to-end catalogue: colour mode updates price and cart payload; pointer drag changes rotation.
  const catalogueContext = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const catalogue = await catalogueContext.newPage();
  await catalogue.goto(url("catalogue.html"), { waitUntil: "networkidle" });
  const firstCard = catalogue.locator("#catalogue .sizecard").first();
  const singlePriceText = await firstCard.locator(".price").innerText();
  const singlePrice = Number(singlePriceText.match(/₹([0-9]+(?:\.[0-9]+)?)/)?.[1]);
  await firstCard.locator('[data-mode="multi"]').click();
  const multiPriceText = await firstCard.locator(".price").innerText();
  const multiPrice = Number(multiPriceText.match(/₹([0-9]+(?:\.[0-9]+)?)/)?.[1]);
  console.log("D-Cut price check:", { singlePriceText, multiPriceText, singlePrice, multiPrice });
  check(multiPrice > singlePrice, "D-Cut: Multi Colour price must be higher than Single Colour");
  const viewer = firstCard.locator(".dcut-rotator");
  const before = await firstCard.locator(".dcut-rotator-model").getAttribute("style");
  const box = await viewer.boundingBox();
  if (box) {
    await catalogue.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5);
    await catalogue.mouse.down();
    await catalogue.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5, { steps: 5 });
    await catalogue.mouse.up();
  }
  const after = await firstCard.locator(".dcut-rotator-model").getAttribute("style");
  check(before !== after, "D-Cut: drag gesture did not change 3D rotation");
  await firstCard.locator('button[data-size]').click();
  const catalogueCart = await catalogue.evaluate(() => JSON.parse(localStorage.getItem("jsbp-cart") || "[]"));
  check(catalogueCart.length === 1 && catalogueCart[0].colour === "Multi Colour",
    "D-Cut: selected colour mode was not saved to cart");
  const selectedRate = Number(await firstCard.locator("button[data-size]").getAttribute("data-rate"));
  check(catalogueCart[0]?.rate === selectedRate && selectedRate > singlePrice, "D-Cut: selected Multi Colour rate was not saved to cart");
  await catalogue.goto(url("cart.html"), { waitUntil: "networkidle" });
  check(await catalogue.locator("#cart .row").count() === 1, "Cart: catalogue item did not appear in cart");
  await catalogue.locator('#cart [data-n="0"]').fill("250");
  await catalogue.locator('#cart [data-n="0"]').press("Tab");
  check((await catalogue.evaluate(() => JSON.parse(localStorage.getItem("jsbp-cart") || "[]")))[0]?.qty === 250,
    "Cart: quantity edit did not persist");
  await catalogue.locator('#cart [data-remove="0"]').click();
  check((await catalogue.evaluate(() => JSON.parse(localStorage.getItem("jsbp-cart") || "[]"))).length === 0,
    "Cart: remove item did not clear it");
  await catalogueContext.close();

  // Bag Studio: preview, reset, quantity preset, invalid PIN validation and add-to-cart.
  const studioContext = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  const studio = await studioContext.newPage();
  await studio.goto(url("product.html?id=d-cut"), { waitUntil: "networkidle" });
  await studio.waitForTimeout(700);
  check(await studio.locator("#stage canvas, #stage svg").count() > 0, "Bag Studio: neither 3D canvas nor SVG fallback rendered");
  await studio.locator("#brand-text").fill("TEST BRAND");
  check(await studio.locator("#front-count").innerText() === "10", "Bag Studio: front character counter did not update");
  await studio.locator("#reset-design").click();
  check(await studio.locator("#brand-text").inputValue() === "", "Bag Studio: reset did not clear front text");
  await studio.locator("#size-preset").selectOption({ label: "12 x 16" });
  check((await studio.locator('#detail-form input[name="size"]').inputValue()).includes("12"), "Bag Studio: size preset did not populate size");
  await studio.locator("#pincode").fill("123");
  await studio.locator("#check-pincode").click();
  check((await studio.locator("#delivery-status").innerText()).includes("6-digit"), "PIN check: invalid PIN was not rejected");
  await studio.locator('#detail-form input[name="qty"]').fill("100");
  await studio.locator('#detail-form input[name="size"]').fill("12 x 16");
  await studio.locator("#detail-form button[type=submit]").click();
  const studioCart = await studio.evaluate(() => JSON.parse(localStorage.getItem("jsbp-cart") || "[]"));
  check(studioCart.length === 1 && studioCart[0].qty === 100 && studioCart[0].size === "12 x 16",
    "Bag Studio: add-to-cart did not save the configured item");
  await studioContext.close();

  // Shop search and contact form WhatsApp hand-off.
  const shopContext = await browser.newContext();
  const shop = await shopContext.newPage();
  await shop.goto(url("products.html"), { waitUntil: "networkidle" });
  await shop.locator("#shop-search").fill("D-Cut");
  check(await shop.locator("#store .item").count() > 0, "Shop: D-Cut search returned no products");
  await shop.locator("#shop-search").fill("no-such-bag");
  check(await shop.locator("#none").isVisible(), "Shop: empty search state did not appear");
  await shop.goto(url("contact.html"), { waitUntil: "networkidle" });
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
