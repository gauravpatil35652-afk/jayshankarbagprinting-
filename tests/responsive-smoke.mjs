import { chromium } from "playwright";

const base = process.env.SITE_URL || "https://gauravpatil35652-afk.github.io/jayshankarbagprinting-/";
const pages = ["", "products.html", "catalogue.html", "product.html", "cart.html", "contact.html", "printing.html", "about.html"];
const viewports = [
  { name: "desktop", width: 1440, height: 900, isMobile: false, hasTouch: false },
  { name: "mobile", width: 384, height: 854, isMobile: true, hasTouch: true }
];
const browser = await chromium.launch({ headless: true });
let failures = [];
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
      const response = await page.goto(new URL(path, base).href, { waitUntil: "networkidle", timeout: 60000 });
      if (!response || !response.ok()) failures.push(`${viewport.name} ${path || "index.html"}: HTTP ${response?.status() ?? "no response"}`);
      await page.waitForTimeout(500);
      const dimensions = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        title: document.title
      }));
      if (dimensions.scrollWidth > dimensions.width + 2) {
        failures.push(`${viewport.name} ${path || "index.html"}: horizontal overflow ${dimensions.scrollWidth}px > ${dimensions.width}px`);
      }
      if (!dimensions.title) failures.push(`${viewport.name} ${path || "index.html"}: missing page title`);
      if (pageErrors.length) failures.push(`${viewport.name} ${path || "index.html"}: JS errors: ${pageErrors.join(" | ")}`);

      if (viewport.isMobile) {
        const menu = page.locator("#menu");
        if (await menu.count()) {
          await menu.click();
          const expanded = await menu.getAttribute("aria-expanded");
          if (expanded !== "true") failures.push(`${path || "index.html"}: mobile menu did not open`);
          await menu.click();
        }
      }
      if (path === "product.html") {
        if (!(await page.locator("#stage").count())) failures.push("product.html: Bag Studio preview missing");
        if (!(await page.locator("#detail-form").count())) failures.push("product.html: product detail form missing");
      }
      if (path === "catalogue.html") {
        const options = page.locator(".dcut-colour-options");
        if (await options.count() === 0) failures.push("catalogue.html: D-Cut colour selector missing");
        else {
          const multi = options.first().locator('[data-mode="multi"]');
          await multi.click();
          if (await multi.getAttribute("aria-pressed") !== "true") failures.push("catalogue.html: Multi Colour selection did not activate");
          const single = options.first().locator('[data-mode="single"]');
          await single.click();
          if (await single.getAttribute("aria-pressed") !== "true") failures.push("catalogue.html: Single Colour selection did not reactivate");
        }
      }
      console.log(`PASS candidate: ${viewport.name} ${path || "index.html"}`);
      await page.close();
    }
    await context.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error("\nSMOKE TEST FAILURES\n" + failures.join("\n"));
  process.exit(1);
}
console.log("\nResponsive smoke tests passed for all 8 pages at desktop and mobile viewports.");
