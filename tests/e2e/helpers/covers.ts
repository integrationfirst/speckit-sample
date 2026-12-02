import { expect, type Page } from "@playwright/test";

/** A 1 × 1 transparent PNG, kept in memory so no binary file lives in the repo (research R-11). */
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

/**
 * Intercepts every request to the Open Library Covers service. `"image"`
 * answers with a tiny PNG; `"fail"` aborts, so the image's `error` event fires.
 * Either way a test can never load a real cover.
 */
export async function mockCovers(
  page: Page,
  mode: "image" | "fail",
): Promise<{ calls: () => number }> {
  let count = 0;
  await page.route("https://covers.openlibrary.org/**", async (route) => {
    count += 1;
    if (mode === "fail") {
      await route.abort();
      return;
    }
    await route.fulfill({ status: 200, contentType: "image/png", body: TINY_PNG });
  });
  return { calls: () => count };
}

/** Every `img` on the page has loaded with real pixels (no broken-image icon). */
export async function expectNoBrokenImages(page: Page): Promise<void> {
  const broken = await page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.alt),
  );
  expect(broken).toEqual([]);
}
