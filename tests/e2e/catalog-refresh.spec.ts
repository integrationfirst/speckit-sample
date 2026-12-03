import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  readStored,
  seedCatalogV2,
  type SeedBook,
} from "./helpers/catalog";
import { expectNoBrokenImages, mockCovers } from "./helpers/covers";
import { fixture, fulfillJson, mockOpenLibrary } from "./helpers/openLibrary";

const LOOKUP = "Look up on Open Library";
const FILLED = "Details filled in from Open Library";
const NOT_FOUND =
  "No book found for this ISBN on Open Library. You can enter the details yourself.";
const UNREACHABLE = "Couldn't reach Open Library.";
const YEAR = "Publication year (optional)";

/** The sample "Clean Code", stored with older extras so every change is visible. */
const CLEAN_CODE: SeedBook = {
  id: "sample-1",
  title: "Clean Code",
  author: "Robert C. Martin",
  isbn: "978-0-13-235088-4",
  year: 2008,
  copies: 3,
};

const CLEAN_CODE_WITH_EXTRAS: SeedBook = {
  ...CLEAN_CODE,
  openLibrary: { subtitle: "Old subtitle", publisher: "Old publisher" },
};

async function openEditForm(page: Page, title = "Clean Code"): Promise<Locator> {
  await page.getByRole("button", { name: `Edit ${title}` }).click();
  const dialog = page.getByRole("dialog", { name: `Edit ${title}` });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function openDetails(page: Page, title = "Clean Code"): Promise<Locator> {
  await page.getByRole("button", { name: `Details for ${title}` }).click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function storedCleanCode(page: Page): Promise<SeedBook | undefined> {
  const stored = await readStored(page);
  return stored?.books.find((b) => b.id === CLEAN_CODE.id);
}

test("AS1 AS2 AS3 AS4 refreshes Clean Code, saves, and shows cover and details after a reload", async ({
  page,
}) => {
  const openLibrary = await mockOpenLibrary(page, (route) =>
    fulfillJson(route, fixture("full-details")),
  );
  const covers = await mockCovers(page, "image");
  await page.goto("/");
  await expect(page.getByRole("img", { name: "Cover of Clean Code" })).toHaveCount(0);
  const dialog = await openEditForm(page);

  // AS1: the lookup sits next to the ISBN field; the search panel does not.
  await expect(dialog.getByRole("button", { name: LOOKUP })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Search Open Library" })).toHaveCount(0);

  await dialog.getByLabel("Title").fill("Old title");
  await dialog.getByRole("button", { name: LOOKUP }).click();

  // AS2: fields filled, announced, nothing stored yet.
  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  await expect(dialog.getByLabel("Author")).toHaveValue("Robert C. Martin");
  await expect(dialog.getByLabel(YEAR)).toHaveValue("2008");
  await expect(dialog.getByLabel("ISBN")).toHaveValue("978-0-13-235088-4");
  await expect(dialog.getByLabel("Copies")).toHaveValue("3");
  expect(await readStored(page)).toBeNull();
  expect(openLibrary.calls()).toBe(1);

  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // AS3 AS4: cover in the list, details shown, ISBN and copies unchanged, after a reload too.
  await page.reload();
  await expect(page.getByRole("img", { name: "Cover of Clean Code" })).toBeVisible();
  await expectNoBrokenImages(page);
  const details = await openDetails(page);
  await expect(details.getByText("A Handbook of Agile Software Craftsmanship")).toBeVisible();
  await expect(details.getByText("Prentice Hall, Pearson Education")).toBeVisible();
  await expect(details.getByText("July 2008")).toBeVisible();
  await expect(details.getByText("431")).toBeVisible();
  await expect(details.getByText("Agile software development")).toBeVisible();
  await expect(details.getByRole("link", { name: "View on Open Library" })).toBeVisible();
  await expect(details.getByRole("link", { name: "Data from Open Library" })).toBeVisible();
  await expect(details.getByText("978-0-13-235088-4")).toBeVisible();
  await expectNoBrokenImages(page);

  const stored = await storedCleanCode(page);
  expect(stored?.isbn).toBe("978-0-13-235088-4");
  expect(stored?.copies).toBe(3);
  expect(stored?.openLibrary?.coverId).toBe(8065615);
  expect(covers.calls()).toBeGreaterThan(0);
});

test("AS5 Cancel after a lookup leaves the book unchanged after a reload", async ({ page }) => {
  await seedCatalogV2(page, [CLEAN_CODE_WITH_EXTRAS]);
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("full-details")));
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openEditForm(page);
  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText(FILLED);

  await dialog.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  expect(await storedCleanCode(page)).toEqual(CLEAN_CODE_WITH_EXTRAS);
  await expect(page.getByRole("img", { name: "Cover of Clean Code" })).toHaveCount(0);
  const details = await openDetails(page);
  await expect(details.getByText("Old subtitle")).toBeVisible();
});

test("AS6 not found shows its message and the book is unchanged", async ({ page }) => {
  await seedCatalogV2(page, [CLEAN_CODE_WITH_EXTRAS]);
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("not-found")));
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openEditForm(page);

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByRole("status")).toHaveText(NOT_FOUND);
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  await expect(dialog.getByLabel("Author")).toHaveValue("Robert C. Martin");
  await expect(dialog.getByLabel(YEAR)).toHaveValue("2008");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await storedCleanCode(page)).toEqual(CLEAN_CODE_WITH_EXTRAS);
});

test("AS7 AS11 a network error shows Try again, passes axe, and the book is unchanged", async ({
  page,
}) => {
  await seedCatalogV2(page, [CLEAN_CODE_WITH_EXTRAS]);
  const openLibrary = await mockOpenLibrary(page); // aborts every request
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openEditForm(page);

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  expect(openLibrary.calls()).toBe(1);
  await expectNoA11yViolations(page); // axe state 2

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  expect(await storedCleanCode(page)).toEqual(CLEAN_CODE_WITH_EXTRAS);
});

test("AS7 no answer after 10 seconds shows the error", async ({ page }) => {
  // page.clock also fakes Date (the year rule); install it at the real time, in this test only.
  await page.clock.install({ time: Date.now() });
  const openLibrary = await mockOpenLibrary(page, () => {
    // Never answer: the request stays pending until the page aborts it.
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openEditForm(page);

  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText("Looking up…");
  await expect.poll(() => openLibrary.calls()).toBe(1);
  await page.clock.runFor(10_000); // LOOKUP_TIMEOUT_MS

  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  expect(await readStored(page)).toBeNull();
});

test("AS10 AS11 the refresh flow works with the keyboard alone", async ({ page }) => {
  let answer: () => void = () => undefined;
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await mockOpenLibrary(page, async (route) => {
    await answered;
    await fulfillJson(route, fixture("full-details"));
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const edit = page.getByRole("button", { name: "Edit Clean Code" });
  await edit.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Edit Clean Code" });
  await expect(dialog.getByLabel("Title")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("ISBN")).toBeFocused();
  await page.keyboard.press("Tab");
  const lookup = dialog.getByRole("button", { name: LOOKUP });
  await expect(lookup).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(dialog.getByRole("status")).toHaveText("Looking up…");
  await expect(lookup).toHaveAttribute("aria-disabled", "true");
  await expect(lookup).toBeFocused();
  answer();
  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expect(lookup).toBeFocused();
  await expectNoA11yViolations(page); // axe state 1

  // Lookup → Year → Copies → Cancel → Save.
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel(YEAR)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Save" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(edit).toBeFocused();
  await expect(page.getByRole("img", { name: "Cover of Clean Code" })).toBeVisible();

  // Escape after a lookup closes the form and stores nothing more.
  const before = await readStored(page);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(edit).toBeFocused();
  expect(await readStored(page)).toEqual(before);
});

test("edge case no horizontal scroll at 320 px with a lookup result showing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await mockOpenLibrary(page, async (route, call) => {
    if (call === 1) {
      await fulfillJson(route, fixture("full-details"));
      return;
    }
    await route.abort();
  });
  await mockCovers(page, "image");
  await page.goto("/");
  const dialog = await openEditForm(page);

  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expectNoHorizontalScroll(page);

  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});
