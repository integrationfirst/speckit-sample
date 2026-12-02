import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const STORAGE_KEY = "library-catalog";

export interface SeedBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  year: number | null;
  copies: number;
  /** data-model.md `Book.openLibrary` (version 2 only). */
  openLibrary?: {
    subtitle?: string;
    publisher?: string;
    publishDate?: string;
    pages?: number;
    subjects?: string[];
    coverId?: number;
    url?: string;
  };
}

/** Stores a raw string under the catalog key before the app loads. */
export async function seedRaw(page: Page, value: string): Promise<void> {
  await page.addInitScript(
    ([key, raw]) => {
      // Only seed on the first load of this page, so reloads see what the app stored.
      if (sessionStorage.getItem("__seeded") === null) {
        localStorage.setItem(key, raw);
        sessionStorage.setItem("__seeded", "1");
      }
    },
    [STORAGE_KEY, value] as const,
  );
}

/** Stores a valid catalog envelope with these books before the app loads. */
export async function seedCatalog(
  page: Page,
  books: readonly SeedBook[],
): Promise<void> {
  await seedRaw(page, JSON.stringify({ version: 1, books }));
}

/** Stores a version 2 catalog envelope (books may carry `openLibrary`) before the app loads. */
export async function seedCatalogV2(
  page: Page,
  books: readonly SeedBook[],
): Promise<void> {
  await seedRaw(page, JSON.stringify({ version: 2, books }));
}

/** The stored catalog envelope, parsed, or `null` when nothing is stored. */
export async function readStored(
  page: Page,
): Promise<{ version: unknown; books: SeedBook[] } | null> {
  const raw = await page.evaluate(
    (key) => localStorage.getItem(key),
    STORAGE_KEY,
  );
  return raw === null
    ? null
    : (JSON.parse(raw) as { version: unknown; books: SeedBook[] });
}

/** Returns a check-digit-valid ISBN-13 derived from n. */
export function validIsbn13(n: number): string {
  const body = `978${String(n).padStart(9, "0")}`;
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    sum += Number(body.charAt(i)) * (i % 2 === 0 ? 1 : 3);
  }
  return `${body}${String((10 - (sum % 10)) % 10)}`;
}

/** Returns `count` valid books titled "Book 0" … "Book <count-1>". */
export function makeBooks(count: number): SeedBook[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `seed-${String(i)}`,
    title: `Book ${String(i)}`,
    author: `Author ${String(i % 17)}`,
    isbn: validIsbn13(i),
    year: null,
    copies: 1,
  }));
}

export async function expectNoA11yViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fits).toBe(true);
}
