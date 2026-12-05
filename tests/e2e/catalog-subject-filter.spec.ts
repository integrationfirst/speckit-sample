import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  seedCatalogV2,
  validIsbn13,
  type SeedBook,
} from "./helpers/catalog";
import { mockCovers } from "./helpers/covers";
import { fixture, fulfillJson, mockOpenLibrary } from "./helpers/openLibrary";

const HINT = "Subjects come from looking a book up on Open Library.";

function book(n: number, title: string, subjects?: string[]): SeedBook {
  const base: SeedBook = {
    id: `b${String(n)}`,
    title,
    author: `Author ${String(n)}`,
    // Never the fixture's 9780132350884, so a looked-up add is not a duplicate (plan Risk 4).
    isbn: validIsbn13(n + 1),
    year: null,
    copies: 1,
  };
  return subjects === undefined ? base : { ...base, openLibrary: { subjects } };
}

const CATALOG: SeedBook[] = [
  book(1, "Alpha Code", ["Programming", "Software engineering"]),
  book(2, "Beta History", ["History"]),
  book(3, "Gamma Art", ["Art", "Software engineering"]),
  book(4, "Delta Plain"),
];

function bookTitles(page: Page): Locator {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

function summary(page: Page): Locator {
  return page.locator("summary");
}

async function openFilter(page: Page): Promise<void> {
  await summary(page).click();
  await expect(page.getByRole("group", { name: "Filter by subject" })).toBeVisible();
}

function subjectBoxes(page: Page): Locator {
  return page.getByRole("group", { name: "Filter by subject" }).getByRole("checkbox");
}

test("AS1 AS2 AS3 selecting and clearing subjects filters the list", async ({ page }) => {
  await seedCatalogV2(page, CATALOG);
  await page.goto("/");
  await expect(summary(page)).toHaveText("Subject");
  await expect(page.getByText(HINT)).toHaveCount(0);

  await openFilter(page);
  await expect(subjectBoxes(page)).toHaveCount(4);
  const labels = await subjectBoxes(page).evaluateAll((boxes) =>
    boxes.map((box) => box.closest("label")?.textContent ?? ""),
  );
  expect(labels).toEqual([
    "Art (1)",
    "History (1)",
    "Programming (1)",
    "Software engineering (2)",
  ]);

  await page.getByRole("checkbox", { name: "History (1)" }).check();
  await page.getByRole("checkbox", { name: "Art (1)" }).check();
  await expect(bookTitles(page)).toHaveText(["Beta History", "Gamma Art"]);
  await expect(summary(page)).toHaveText("Subject · 2 selected");

  await page.getByRole("button", { name: "Clear subjects" }).click();
  await expect(bookTitles(page)).toHaveText([
    "Alpha Code",
    "Beta History",
    "Delta Plain",
    "Gamma Art",
  ]);
  await expect(summary(page)).toHaveText("Subject");
});

test("AS4 AS5 variant spellings show as one option", async ({ page }) => {
  await seedCatalogV2(page, [
    book(1, "One", ["Software engineering"]),
    book(2, "Two", ["software engineering "]),
    book(3, "Three", ["Software engineering"]),
  ]);
  await page.goto("/");
  await openFilter(page);

  await expect(subjectBoxes(page)).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Software engineering (3)" })).toBeVisible();
});

test("AS6 adding a looked-up book shows its subjects without a reload", async ({ page }) => {
  await seedCatalogV2(page, [book(2, "Beta History", ["History"])]);
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("full-details")));
  await mockCovers(page, "image");
  await page.goto("/");

  await page.getByRole("button", { name: "Add book" }).click();
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await dialog.getByLabel("ISBN").fill("9780132350884");
  await dialog.getByRole("button", { name: "Look up on Open Library" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Details filled in from Open Library");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await openFilter(page);
  await expect(page.getByRole("checkbox", { name: "Agile software development (1)" })).toBeVisible();
  await expect(subjectBoxes(page)).toHaveCount(6);
});

test("AS7 deleting the last book with a selected subject removes the option", async ({
  page,
}) => {
  await seedCatalogV2(page, CATALOG);
  await page.goto("/");
  await openFilter(page);
  await page.getByRole("checkbox", { name: "Art (1)" }).check();
  await expect(bookTitles(page)).toHaveText(["Gamma Art"]);

  await page.getByRole("button", { name: "Remove Gamma Art" }).click();
  await page.getByRole("dialog", { name: "Remove book?" }).getByRole("button", { name: "Remove" }).click();

  await expect(page.getByRole("checkbox", { name: /^Art/ })).toHaveCount(0);
  await expect(summary(page)).toHaveText("Subject");
  await expect(bookTitles(page)).toHaveText(["Alpha Code", "Beta History", "Delta Plain"]);
  await expect(page.getByRole("checkbox", { name: "Software engineering (1)" })).toBeVisible();
});

test("AS8 sample-only catalog shows the hint and passes axe", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText(HINT)).toBeVisible();
  await expect(summary(page)).toHaveCount(0);
  await expectNoA11yViolations(page); // axe state 2
});

test("AS9 search text and a subject combine", async ({ page }) => {
  await seedCatalogV2(page, CATALOG);
  await page.goto("/");
  await openFilter(page);
  await page.getByRole("checkbox", { name: "Software engineering (2)" }).check();
  await expect(bookTitles(page)).toHaveText(["Alpha Code", "Gamma Art"]);

  await page.getByRole("searchbox", { name: "Search by title or author" }).fill("gamma");
  await expect(bookTitles(page)).toHaveText(["Gamma Art"]);

  await page.getByRole("searchbox", { name: "Search by title or author" }).fill("beta");
  await expect(bookTitles(page)).toHaveCount(0);
  await expect(
    page.getByText("No books match “beta” in the selected subjects."),
  ).toBeVisible();
});

test("AS10 the filter works with the keyboard alone", async ({ page }) => {
  await seedCatalogV2(page, [
    book(1, "Alpha", ["Art"]),
    book(2, "Beta", ["History"]),
    book(3, "Gamma"),
  ]);
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search by title or author" }).focus();

  await page.keyboard.press("Tab");
  await expect(summary(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "Filter by subject" })).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox", { name: "Art (1)" })).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox", { name: "History (1)" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Art (1)" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "History (1)" })).toBeChecked();
  await expect(bookTitles(page)).toHaveText(["Alpha", "Beta"]);
  await expectNoA11yViolations(page); // axe state 1: open, two options checked

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Clear subjects" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(summary(page)).toBeFocused();
  await expect(bookTitles(page)).toHaveText(["Alpha", "Beta", "Gamma"]);
});

test("AS11 no horizontal scroll at 320 px with the filter open", async ({ page }) => {
  const long =
    "A very long subject name that keeps going well past the width of a small phone screen";
  const unbroken = "Supercalifragilisticexpialidociousnessesandmorewordswithoutanyspaces";
  const books = Array.from({ length: 5 }, (_, i) =>
    book(i + 1, `Book ${String(i + 1)}`, [
      `Subject ${String(i)}a`,
      `Subject ${String(i)}b`,
      `Subject ${String(i)}c`,
      i === 0 ? long : `Subject ${String(i)}d`,
      i === 1 ? unbroken : `Subject ${String(i)}e`,
    ]),
  );
  await seedCatalogV2(page, books);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");

  await openFilter(page);
  await expect(subjectBoxes(page)).toHaveCount(25);
  await page.getByRole("checkbox", { name: `${long} (1)` }).check();
  await page.getByRole("checkbox", { name: `${unbroken} (1)` }).check();

  await expect(page.getByRole("button", { name: "Clear subjects" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
});
