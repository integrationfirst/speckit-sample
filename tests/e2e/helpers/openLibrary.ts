import { readFileSync } from "node:fs";
import type { Page, Route } from "@playwright/test";

export type FixtureName =
  | "clean-code"
  | "not-found"
  | "many-authors"
  | "sparse"
  | "text-date"
  | "full-details"
  | "search-refactoring"
  | "search-empty"
  | "refactoring";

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

/** Answers, aborts or never answers one routed request; `call` counts from 1 per path. */
export type RouteHandler = (route: Route, call: number) => Promise<void> | void;

/**
 * Intercepts every request to Open Library and dispatches by path (research
 * R-11): `/search.json` → `search`, `/api/books` → `books`. Any other path, or
 * a path whose handler is missing, is aborted, so a test can never reach the
 * real service.
 */
export async function mockOpenLibraryRoutes(
  page: Page,
  handlers: { search?: RouteHandler; books?: RouteHandler },
): Promise<{ searchCalls: () => number; bookCalls: () => number; searchUrls: () => string[] }> {
  const urls: string[] = [];
  let bookCount = 0;
  await page.route("https://openlibrary.org/**", async (route) => {
    const url = route.request().url();
    const { pathname } = new URL(url);
    if (pathname === "/search.json") {
      urls.push(url);
      if (handlers.search === undefined) {
        await route.abort();
        return;
      }
      await handlers.search(route, urls.length);
      return;
    }
    if (pathname === "/api/books") {
      bookCount += 1;
      if (handlers.books === undefined) {
        await route.abort();
        return;
      }
      await handlers.books(route, bookCount);
      return;
    }
    await route.abort();
  });
  return {
    searchCalls: () => urls.length,
    bookCalls: () => bookCount,
    searchUrls: () => [...urls],
  };
}
