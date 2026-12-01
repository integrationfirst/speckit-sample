import { expect, test, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  seedCatalog,
  seedRaw,
  validIsbn13,
} from "./helpers/catalog";

const SORTED_SAMPLE_TITLES = [
  "Clean Code",
  "Design Patterns",
  "Effective Java",
  "Refactoring",
  "The Mythical Man-Month",
  "The Pragmatic Programmer",
];

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

test("US1-AS1 first visit lists the sample books sorted, with all details", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("banner")).toContainText("Library Catalog");
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(bookTitles(page)).toHaveText(SORTED_SAMPLE_TITLES);

  const effectiveJava = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Effective Java" }) });
  await expect(effectiveJava).toContainText("Joshua Bloch");
  await expect(effectiveJava).toContainText("978-0-13-468599-1");
  await expect(effectiveJava).toContainText("2017");
  await expect(effectiveJava).toContainText("Copies");

  const mythical = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "The Mythical Man-Month" }) });
  await expect(mythical).toContainText("Not known");

  await expectNoA11yViolations(page);
});

test("US1-AS2 reload keeps the same books in the same order", async ({ page }) => {
  await seedCatalog(page, [
    { id: "a", title: "Zebra Tales", author: "Z", isbn: validIsbn13(1), year: 2000, copies: 1 },
    { id: "b", title: "Apple Stories", author: "A", isbn: validIsbn13(2), year: null, copies: 2 },
  ]);
  await page.goto("/");
  await expect(bookTitles(page)).toHaveText(["Apple Stories", "Zebra Tales"]);

  await page.reload();

  await expect(bookTitles(page)).toHaveText(["Apple Stories", "Zebra Tales"]);
});

test("US1-AS3 a stored empty catalog shows the empty state, also after reload", async ({
  page,
}) => {
  await seedCatalog(page, []);
  await page.goto("/");

  await expect(page.getByText("The catalog has no books yet.")).toBeVisible();
  await expect(bookTitles(page)).toHaveCount(0);
  await expectNoA11yViolations(page);

  await page.reload();
  await expect(page.getByText("The catalog has no books yet.")).toBeVisible();
});

test("US1-AS4 unreadable stored data shows the sample books", async ({ page }) => {
  await seedRaw(page, "{oops");
  await page.goto("/");

  await expect(bookTitles(page)).toHaveText(SORTED_SAMPLE_TITLES);
});

test("long titles and authors wrap at 320px without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await seedCatalog(page, [
    {
      id: "long",
      title: "A".repeat(220),
      author: "B".repeat(220),
      isbn: validIsbn13(3),
      year: 1999,
      copies: 1,
    },
  ]);
  await page.goto("/");

  await expect(bookTitles(page)).toHaveCount(1);
  await expectNoHorizontalScroll(page);
});
