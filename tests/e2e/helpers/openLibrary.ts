import { readFileSync } from "node:fs";
import type { Page, Route } from "@playwright/test";

export type FixtureName =
  | "clean-code"
  | "not-found"
  | "many-authors"
  | "sparse"
  | "text-date"
  | "full-details";

/** Reads a recorded Open Library answer from tests/fixtures/open-library/. */
export function fixture(name: FixtureName): unknown {
  const url = new URL(`../../fixtures/open-library/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as unknown;
}

/** Answers a routed request with a JSON body. */
export async function fulfillJson(
  route: Route,
  body: unknown,
  status = 200,
): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: { "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify(body),
  });
}

/**
 * Intercepts every request to Open Library (research R-10). Each request is
 * counted and passed to `handler`; without a handler it is aborted, so a test
 * can never reach the real service.
 */
export async function mockOpenLibrary(
  page: Page,
  handler?: (route: Route, call: number) => Promise<void> | void,
): Promise<{ calls: () => number }> {
  let count = 0;
  await page.route("https://openlibrary.org/**", async (route) => {
    count += 1;
    if (handler === undefined) {
      await route.abort();
      return;
    }
    await handler(route, count);
  });
  return { calls: () => count };
}
