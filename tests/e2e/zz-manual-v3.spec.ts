import { test } from "@playwright/test";

const cases = [
  { name: "320", width: 320, height: 640, scale: 1 },
  { name: "1280", width: 1280, height: 800, scale: 1 },
  { name: "1280-zoom200", width: 640, height: 400, scale: 2 },
  { name: "320-zoom200", width: 160, height: 320, scale: 2 },
];

for (const c of cases) {
  test(`v3 ${c.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: c.width, height: c.height },
      deviceScaleFactor: c.scale,
    });
    const page = await ctx.newPage();
    await page.goto("http://localhost:4173/");
    const m = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    console.log(`V3 ${c.name}: ${JSON.stringify(m)}`);
    await page.screenshot({ path: `/tmp/v3-${c.name}.png`, fullPage: true });
    await ctx.close();
  });
}
