import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  readStored,
  seedCatalog,
} from "./helpers/catalog";
import { expectNoBrokenImages, mockCovers } from "./helpers/covers";
import {
  fixture,
  fulfillJson,
  mockOpenLibraryRoutes,
  type RouteHandler,
} from "./helpers/openLibrary";

const SEARCH = "Search Open Library";
const QUERY = "Title or author";
const RESULTS = "Open Library results";
const YEAR = "Publication year (optional)";
const FILLED = "Details filled in from Open Library";
const NOTICE = "This book has no ISBN on Open Library. Enter the ISBN by hand.";
const REFACTORING = /^Refactoring /;
const FIELDS = "key,title,author_name,first_publish_year,isbn,cover_i";

const answerSearch: RouteHandler = (route) => fulfillJson(route, fixture("search-refactoring"));
const answerBooks: RouteHandler = (route) => fulfillJson(route, fixture("refactoring"));

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

async function openAddForm(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Add book" }).click();
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Opens the search panel and returns it. */
async function openSearch(dialog: Locator): Promise<Locator> {
  await dialog.getByRole("button", { name: SEARCH }).click();
  const panel = dialog.getByRole("region", { name: SEARCH });
  await expect(panel.getByRole("textbox", { name: QUERY })).toBeFocused();
  return panel;
}

function input(dialog: Locator, name: string): Locator {
  return dialog.getByLabel(name, { exact: true });
}

/** Fills the three required fields and saves; the book must appear in the list. */
async function saveByHand(page: Page, dialog: Locator) {
  await expect(input(dialog, "Title")).toHaveValue("Typed Title");
  await expect(input(dialog, "Author")).toHaveValue("Typed Author");
  await input(dialog, "ISBN").fill("9780201485677");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bookTitles(page)).toHaveText(["Typed Title"]);
}

// Start empty so the picked book can be added.
test.beforeEach(async ({ page }) => {
  await seedCatalog(page, []);
});

test("AS1 AS2 AS5 AS6 AS8 searches, lists results, picks one and saves only on Save", async ({
  page,
}) => {
  const bookUrls: string[] = [];
  const openLibrary = await mockOpenLibraryRoutes(page, {
    search: answerSearch,
    books: (route) => {
      bookUrls.push(route.request().url());
      return answerBooks(route, bookUrls.length);
    },
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openAddForm(page);
  const toggle = dialog.getByRole("button", { name: SEARCH });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  const panel = await openSearch(dialog);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await panel.getByRole("textbox", { name: QUERY }).fill("refactoring fowler");

  const list = panel.getByRole("list", { name: RESULTS });
  await expect(list.getByRole("button")).toHaveCount(10);
  await expect(panel.getByRole("status")).toHaveText("10 results");
  expect(openLibrary.searchCalls()).toBe(1);
  const url = new URL(openLibrary.searchUrls()[0] ?? "");
  expect(url.searchParams.get("q")).toBe("refactoring fowler");
  expect(url.searchParams.get("fields")).toBe(FIELDS);
  expect(url.searchParams.get("limit")).toBe("10");
  const before = await readStored(page);

  await list.getByRole("button", { name: REFACTORING }).click();

  await expect(input(dialog, "Title")).toHaveValue("Refactoring");
  await expect(input(dialog, "Author")).toHaveValue("Martin Fowler, Kent Beck");
  await expect(input(dialog, "ISBN")).toHaveValue("9780201485677");
  await expect(input(dialog, YEAR)).toHaveValue("1999");
  await expect(dialog.getByText(FILLED)).toBeVisible();
  expect(bookUrls).toHaveLength(1);
  expect(bookUrls[0]).toContain("bibkeys=ISBN:9780201485677");
  expect(openLibrary.bookCalls()).toBe(1);
  expect(await readStored(page)).toEqual(before);

  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bookTitles(page)).toHaveText(["Refactoring"]);
  const stored = await readStored(page);
  expect(stored?.books.map((book) => book.isbn)).toEqual(["9780201485677"]);
});

test("AS3 AS4 short text sends nothing; quick typing sends one search", async ({ page }) => {
  const openLibrary = await mockOpenLibraryRoutes(page, { search: answerSearch });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openAddForm(page);
  const panel = await openSearch(dialog);
  const query = panel.getByRole("textbox", { name: QUERY });

  await query.fill("re");
  await page.waitForTimeout(800);
  expect(openLibrary.searchCalls()).toBe(0);

  await query.fill("");
  await query.pressSequentially("refactoring");
  await expect(panel.getByRole("status")).toHaveText("10 results");
  await page.waitForTimeout(800);

  expect(openLibrary.searchCalls()).toBe(1);
  expect(new URL(openLibrary.searchUrls()[0] ?? "").searchParams.get("q")).toBe("refactoring");
});

test("AS9 a result without an ISBN asks for it by hand", async ({ page }) => {
  const openLibrary = await mockOpenLibraryRoutes(page, {
    search: answerSearch,
    books: answerBooks,
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openAddForm(page);
  const panel = await openSearch(dialog);
  await panel.getByRole("textbox", { name: QUERY }).fill("legacy code");

  await panel
    .getByRole("button", { name: /^Working Effectively with Legacy Code/ })
    .click();

  await expect(input(dialog, "Title")).toHaveValue("Working Effectively with Legacy Code");
  await expect(input(dialog, "Author")).toHaveValue("Michael C. Feathers");
  await expect(input(dialog, "ISBN")).toHaveValue("");
  await expect(input(dialog, "ISBN")).toBeFocused();
  await expect(dialog.getByText(NOTICE)).toBeVisible();
  expect(openLibrary.bookCalls()).toBe(0);
});

test("AS10 AS15 no matches shows its message, passes axe and the form still saves by hand", async ({
  page,
}) => {
  await mockOpenLibraryRoutes(page, {
    search: (route) => fulfillJson(route, fixture("search-empty")),
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openAddForm(page);
  await input(dialog, "Title").fill("Typed Title");
  await input(dialog, "Author").fill("Typed Author");
  const panel = await openSearch(dialog);

  await panel.getByRole("textbox", { name: QUERY }).fill("zzzzzz");

  await expect(panel.getByRole("status")).toHaveText("No books found on Open Library");
  await expect(panel.getByRole("list")).toHaveCount(0);
  await expectNoA11yViolations(page); // UI contract axe state 2
  await saveByHand(page, dialog);
});

test("AS11 a network error shows its message and the form still saves by hand", async ({
  page,
}) => {
  await mockOpenLibraryRoutes(page, { search: (route) => route.abort() });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openAddForm(page);
  await input(dialog, "Title").fill("Typed Title");
  await input(dialog, "Author").fill("Typed Author");
  const panel = await openSearch(dialog);

  await panel.getByRole("textbox", { name: QUERY }).fill("refactoring");

  await expect(panel.getByRole("status")).toHaveText("Couldn't reach Open Library.");
  await saveByHand(page, dialog);
});

test("AS12 a search with no answer after 10 seconds shows its message and the form still saves by hand", async ({
  page,
}) => {
  // page.clock also fakes Date (the year rule); install it at the real time, in this test only.
  await page.clock.install({ time: Date.now() });
  const openLibrary = await mockOpenLibraryRoutes(page, {
    search: () => {
      // Never answer: the request stays pending until the page aborts it.
    },
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openAddForm(page);
  await input(dialog, "Title").fill("Typed Title");
  await input(dialog, "Author").fill("Typed Author");
  const panel = await openSearch(dialog);

  await panel.getByRole("textbox", { name: QUERY }).fill("refactoring");
  await page.clock.runFor(400);
  await expect.poll(() => openLibrary.searchCalls()).toBe(1);
  await expect(panel.getByRole("status")).toHaveText("");
  await page.clock.runFor(10_000);

  await expect(panel.getByRole("status")).toHaveText(
    "Open Library is taking too long to answer.",
  );
  await saveByHand(page, dialog);
});

test("AS13 AS15 the whole flow works with the keyboard alone", async ({ page }) => {
  await mockOpenLibraryRoutes(page, { search: answerSearch, books: answerBooks });
  await mockCovers(page, "image");
  await page.goto("/");
  await page.getByRole("button", { name: "Add book" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await expect(input(dialog, "Title")).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  const toggle = dialog.getByRole("button", { name: SEARCH });
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Enter");
  const panel = dialog.getByRole("region", { name: SEARCH });
  await expect(panel.getByRole("textbox", { name: QUERY })).toBeFocused();
  await page.keyboard.type("refactoring");
  await page.keyboard.press("Enter"); // never submits the form
  await expect(panel.getByRole("status")).toHaveText("10 results");
  await expect(page.getByRole("dialog", { name: "Add book" })).toBeVisible();

  await page.keyboard.press("Tab");
  const first = panel.getByRole("button", { name: REFACTORING });
  await expect(first).toBeFocused();
  await expectNoA11yViolations(page); // UI contract axe state 1
  await page.keyboard.press("Enter");

  await expect(input(dialog, "Title")).toBeFocused();
  await expect(input(dialog, "Title")).toHaveValue("Refactoring");
  await expect(input(dialog, "Author")).toHaveValue("Martin Fowler, Kent Beck");
  await expect(input(dialog, "ISBN")).toHaveValue("9780201485677");
  await expect(input(dialog, YEAR)).toHaveValue("1999");
  await expect(panel.getByRole("list")).toHaveCount(0);
});

test("AS14 no horizontal scroll at 320 px with long results showing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await mockOpenLibraryRoutes(page, { search: answerSearch });
  const covers = await mockCovers(page, "fail");
  await page.goto("/");
  const dialog = await openAddForm(page);
  const panel = await openSearch(dialog);

  await panel.getByRole("textbox", { name: QUERY }).fill("refactoring");

  const buttons = panel.getByRole("list", { name: RESULTS }).getByRole("button");
  await expect(buttons).toHaveCount(10);
  await expect(panel.getByRole("button", { name: /^Supercalifragilistic/ })).toBeVisible();
  // Bring each lazy cover into view so every one is requested and fails.
  for (const button of await buttons.all()) {
    await button.scrollIntoViewIfNeeded();
  }
  await expect.poll(() => covers.calls()).toBeGreaterThan(0);
  await expect(panel.locator("img")).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await expectNoBrokenImages(page);
});
