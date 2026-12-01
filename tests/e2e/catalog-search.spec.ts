import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, makeBooks, seedCatalog } from "./helpers/catalog";

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

function searchBox(page: Page) {
  return page.getByRole("searchbox", { name: "Search by title or author" });
}

test("US3-AS1 typing part of a title in any case narrows the list", async ({
  page,
}) => {
  await page.goto("/");

  await searchBox(page).pressSequentially("CLEAN");

  await expect(bookTitles(page)).toHaveText(["Clean Code"]);
});

test("US3-AS2 typing part of an author's name narrows the list", async ({
  page,
}) => {
  await page.goto("/");

  await searchBox(page).fill("fowler");

  await expect(bookTitles(page)).toHaveText(["Refactoring"]);
});

test("US3-AS3 a search with no match shows the no-results message", async ({
  page,
}) => {
  await page.goto("/");

  await searchBox(page).fill("zzz");

  await expect(page.getByRole("status").filter({ hasText: "No books match" })).toHaveText(
    "No books match “zzz”.",
  );
  await expect(bookTitles(page)).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test("US3-AS4 clearing the search lists every book again", async ({ page }) => {
  await page.goto("/");
  await searchBox(page).fill("fowler");
  await expect(bookTitles(page)).toHaveCount(1);

  await searchBox(page).fill("");

  await expect(bookTitles(page)).toHaveCount(6);
});

test("SC-003 with 200 books the list narrows within half a second of a keystroke", async ({
  page,
}) => {
  await seedCatalog(page, makeBooks(200));
  await page.goto("/");
  await expect(bookTitles(page)).toHaveCount(200);
  await searchBox(page).fill("Book 1");
  // "Book 1", "Book 10"–"Book 19", "Book 100"–"Book 199"
  await expect(bookTitles(page)).toHaveCount(111);

  await searchBox(page).press("9");

  // "Book 19", "Book 190"–"Book 199"
  await expect(bookTitles(page)).toHaveCount(11, { timeout: 500 });
});
