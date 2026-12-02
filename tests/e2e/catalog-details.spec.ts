import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  makeBooks,
  readStored,
  seedCatalog,
  seedCatalogV2,
  type SeedBook,
} from "./helpers/catalog";
import { expectNoBrokenImages, mockCovers } from "./helpers/covers";
import { fixture, fulfillJson, mockOpenLibrary } from "./helpers/openLibrary";

const CREDIT = "Data from Open Library";
const VIEW = "View on Open Library";
const SUBJECTS = [
  "Agile software development",
  "Computer software",
  "Reliability",
  "Software engineering",
  "Quality control",
];

const HAND_BOOK: SeedBook = {
  id: "hand-1",
  title: "Hand Made",
  author: "Someone",
  isbn: "9780134685991",
  year: 2017,
  copies: 2,
};

const LOOKED_UP_BOOK: SeedBook = {
  id: "ol-1",
  title: "Clean Code",
  author: "Robert C. Martin",
  isbn: "9780132350884",
  year: 2008,
  copies: 1,
  openLibrary: {
    subtitle: "A Handbook of Agile Software Craftsmanship",
    publisher: "Prentice Hall, Pearson Education",
    publishDate: "July 2008",
    pages: 431,
    subjects: SUBJECTS,
    coverId: 8065615,
    url: "https://openlibrary.org/books/OL22853304M",
  },
};

function bookItem(page: Page, title: string): Locator {
  return page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 3, name: title }) });
}

function listCredit(page: Page): Locator {
  return page.getByRole("main").getByRole("link", { name: CREDIT });
}

async function expectCoverLoaded(cover: Locator): Promise<void> {
  await expect(cover).toBeVisible();
  await expect(cover).toHaveJSProperty("complete", true);
  await expect(cover).toHaveJSProperty("naturalWidth", 1);
}

async function lookUpAndSaveCleanCode(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Add book" }).click();
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await dialog.getByLabel("ISBN").fill("9780132350884");
  await dialog.getByRole("button", { name: "Look up on Open Library" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Details filled in from Open Library");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function expectFullDetails(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Details for Clean Code" }).click();
  const dialog = page.getByRole("dialog", { name: "Clean Code" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("A Handbook of Agile Software Craftsmanship")).toBeVisible();
  const cover = dialog.getByRole("img", { name: "Cover of Clean Code" });
  await expect(cover).toHaveAttribute(
    "src",
    "https://covers.openlibrary.org/b/id/8065615-M.jpg?default=false",
  );
  await expectCoverLoaded(cover);
  await expect(dialog.locator("dt")).toHaveText([
    "Author",
    "Publisher",
    "Publish date",
    "Year",
    "Pages",
    "Subjects",
    "ISBN",
    "Copies",
  ]);
  await expect(dialog.getByText("Robert C. Martin")).toBeVisible();
  await expect(dialog.getByText("Prentice Hall, Pearson Education")).toBeVisible();
  await expect(dialog.getByText("July 2008")).toBeVisible();
  await expect(dialog.getByText("431")).toBeVisible();
  await expect(dialog.getByRole("listitem")).toHaveText(SUBJECTS);
  await expect(dialog.getByRole("link", { name: VIEW })).toHaveAttribute(
    "href",
    "https://openlibrary.org/books/OL22853304M",
  );
  await expect(dialog.getByRole("link", { name: CREDIT })).toHaveAttribute(
    "href",
    "https://openlibrary.org/",
  );
  return dialog;
}

test("AS1 AS2 AS3 AS8 AS13 looks up, saves and shows the cover and every detail", async ({
  page,
}) => {
  await seedCatalogV2(page, [HAND_BOOK]);
  const openLibrary = await mockOpenLibrary(page, (route) =>
    fulfillJson(route, fixture("full-details")),
  );
  await mockCovers(page, "image");
  await page.goto("/");

  await lookUpAndSaveCleanCode(page);

  const cover = bookItem(page, "Clean Code").getByRole("img", { name: "Cover of Clean Code" });
  await expect(cover).toHaveAttribute(
    "src",
    "https://covers.openlibrary.org/b/id/8065615-S.jpg?default=false",
  );
  await expectCoverLoaded(cover);
  await expect(bookItem(page, "Hand Made").locator("img")).toHaveCount(0);
  await expect(listCredit(page)).toHaveCount(1);
  await expect(listCredit(page)).toHaveAttribute("href", "https://openlibrary.org/");
  expect(openLibrary.calls()).toBe(1);
  await expectNoBrokenImages(page);
  await expectNoA11yViolations(page); // axe state 1: loaded cover, placeholder and credit

  const stored = await readStored(page);
  expect(stored?.version).toBe(2);
  const saved = stored?.books.find((b) => b.title === "Clean Code");
  expect(saved?.openLibrary).toEqual(LOOKED_UP_BOOK.openLibrary);
  expect(JSON.stringify(stored)).not.toMatch(/data:image|base64|covers\.openlibrary\.org/);

  await expectFullDetails(page);
});

test("AS4 everything is still there after a reload", async ({ page }) => {
  await seedCatalogV2(page, []);
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("full-details")));
  await mockCovers(page, "image");
  await page.goto("/");
  await lookUpAndSaveCleanCode(page);

  await page.reload();

  await expectCoverLoaded(
    bookItem(page, "Clean Code").getByRole("img", { name: "Cover of Clean Code" }),
  );
  await expect(listCredit(page)).toBeVisible();
  await expectFullDetails(page);
  expect((await readStored(page))?.version).toBe(2);
});

test("AS5 AS7 a book added by hand shows the placeholder and only its own fields", async ({
  page,
}) => {
  await seedCatalogV2(page, []);
  await mockOpenLibrary(page);
  const covers = await mockCovers(page, "image");
  await page.goto("/");
  await page.getByRole("button", { name: "Add book" }).click();
  const form = page.getByRole("dialog", { name: "Add book" });
  await form.getByLabel("Title").fill("Hand Made");
  await form.getByLabel("Author").fill("Someone");
  await form.getByLabel("ISBN").fill("9780134685991");
  await form.getByLabel("Publication year (optional)").fill("2017");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const item = bookItem(page, "Hand Made");
  await expect(item).toBeVisible();
  await expect(item.locator("img")).toHaveCount(0);
  await expect(item.locator('[aria-hidden="true"]').first()).toBeVisible();
  await expect(listCredit(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Details for Hand Made" }).click();
  const dialog = page.getByRole("dialog", { name: "Hand Made" });
  await expect(dialog.locator("dt")).toHaveText(["Author", "Year", "ISBN", "Copies"]);
  await expect(dialog.locator("img")).toHaveCount(0);
  await expect(dialog.getByRole("link")).toHaveCount(0);
  expect(covers.calls()).toBe(0);
});

test("AS6 covers that fail to load show placeholders and no broken image", async ({ page }) => {
  await seedCatalogV2(page, [LOOKED_UP_BOOK]);
  await mockOpenLibrary(page);
  const covers = await mockCovers(page, "fail");
  await page.goto("/");

  const item = bookItem(page, "Clean Code");
  await expect(item).toBeVisible();
  await expect.poll(() => covers.calls()).toBeGreaterThan(0);
  await expect(item.locator("img")).toHaveCount(0);
  await expect(item.locator('[aria-hidden="true"]').first()).toBeVisible();
  await expectNoBrokenImages(page);

  await page.getByRole("button", { name: "Details for Clean Code" }).click();
  const dialog = page.getByRole("dialog", { name: "Clean Code" });
  await expect(dialog.getByRole("link", { name: VIEW })).toBeVisible();
  await expect(dialog.locator("img")).toHaveCount(0);
  await expect(dialog.locator('[aria-hidden="true"]').first()).toBeVisible();
  await expectNoBrokenImages(page);
});

test("AS9 AS10 a version 1 catalog loads and becomes version 2 at the first change", async ({
  page,
}) => {
  const books = makeBooks(3);
  await seedCatalog(page, books);
  await mockOpenLibrary(page);
  await mockCovers(page, "image");
  await page.goto("/");
  await page.reload();

  for (const book of books) {
    const item = bookItem(page, book.title);
    await expect(item).toBeVisible();
    await expect(item.locator("img")).toHaveCount(0);
  }
  expect((await readStored(page))?.version).toBe(1);

  await page.getByRole("button", { name: "Edit Book 1" }).click();
  const form = page.getByRole("dialog", { name: "Edit Book 1" });
  await form.getByLabel("Copies").fill("4");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const stored = await readStored(page);
  expect(stored?.version).toBe(2);
  expect(stored?.books.map((b) => b.id).sort()).toEqual(books.map((b) => b.id).sort());
  expect(stored?.books.find((b) => b.id === "seed-1")?.copies).toBe(4);
});

test("AS11 AS13 opens and closes Details with the keyboard only", async ({ page }) => {
  await seedCatalogV2(page, [LOOKED_UP_BOOK]);
  await mockOpenLibrary(page);
  await mockCovers(page, "image");
  await page.goto("/");
  const details = page.getByRole("button", { name: "Details for Clean Code" });

  for (let i = 0; i < 20; i++) {
    if (await details.evaluate((el) => el === document.activeElement)) {
      break;
    }
    await page.keyboard.press("Tab");
  }
  await expect(details).toBeFocused();

  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Clean Code" });
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  await expectCoverLoaded(dialog.getByRole("img", { name: "Cover of Clean Code" }));
  await expectNoA11yViolations(page); // axe state 2: details view open

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(details).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(details).toBeFocused();
});

test("AS12 no horizontal scroll at 320 px with covers and with details open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const long = "Extraordinarilylongwordwithoutanybreakopportunitieswhatsoever";
  await seedCatalogV2(page, [
    {
      ...LOOKED_UP_BOOK,
      title: `A Very Long Title ${long}`,
      openLibrary: {
        ...LOOKED_UP_BOOK.openLibrary,
        subtitle: `A very long subtitle that keeps going and going ${long}`,
        publisher: `First ${long} Publishing House, Second ${long} Press`,
        subjects: [1, 2, 3, 4, 5].map((n) => `Subject ${String(n)} ${long}`),
      },
    },
  ]);
  await mockOpenLibrary(page);
  await mockCovers(page, "image");
  await page.goto("/");

  await expect(page.getByRole("main").getByRole("img")).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.getByRole("button", { name: /^Details for A Very Long Title/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expectNoHorizontalScroll(page);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
