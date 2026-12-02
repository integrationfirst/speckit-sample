import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  seedCatalog,
} from "./helpers/catalog";
import { fixture, fulfillJson, mockOpenLibrary } from "./helpers/openLibrary";

const LOOKUP = "Look up on Open Library";
const FILLED = "Details filled in from Open Library";
const NOT_FOUND =
  "No book found for this ISBN on Open Library. You can enter the details yourself.";
const UNREACHABLE = "Couldn't reach Open Library.";
const YEAR = "Publication year (optional)";

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

async function openAddForm(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Add book" }).click();
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await expect(dialog).toBeVisible();
  return dialog;
}

// The sample catalog already holds Clean Code; start empty so it can be added.
test.beforeEach(async ({ page }) => {
  await seedCatalog(page, []);
});

test("AS1 AS14 fills title, author and year, keeps ISBN and copies, saves nothing", async ({
  page,
}) => {
  const openLibrary = await mockOpenLibrary(page, (route) =>
    fulfillJson(route, fixture("clean-code")),
  );
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("978-0-13-235088-4");

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  await expect(dialog.getByLabel("Author")).toHaveValue("Robert C. Martin");
  await expect(dialog.getByLabel(YEAR)).toHaveValue("2008");
  await expect(dialog.getByLabel("ISBN")).toHaveValue("978-0-13-235088-4");
  await expect(dialog.getByLabel("Copies")).toHaveValue("1");
  expect(openLibrary.calls()).toBe(1);
  await expectNoA11yViolations(page); // axe state 1

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bookTitles(page)).toHaveCount(0);
});

test("AS2 saving after a lookup adds the book to the catalog", async ({ page }) => {
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("clean-code")));
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("9780132350884");
  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText(FILLED);

  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bookTitles(page)).toHaveText(["Clean Code"]);
  await expect(page.getByRole("main").getByText("Robert C. Martin")).toBeVisible();
});

test("AS4 an invalid ISBN shows the ISBN error and sends no request", async ({ page }) => {
  const openLibrary = await mockOpenLibrary(page);
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("12345");

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByText("Enter a valid ISBN-10 or ISBN-13.")).toBeVisible();
  await expect(dialog.getByLabel("ISBN")).toBeFocused();
  await expect(dialog.getByRole("status")).toHaveText("");
  expect(openLibrary.calls()).toBe(0);
});

test("AS5 AS14 not found: message, then the book can be added by hand", async ({ page }) => {
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("not-found")));
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("9780132350884");

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByRole("status")).toHaveText(NOT_FOUND);
  await expect(dialog.getByLabel("Title")).toHaveValue("");
  await expectNoA11yViolations(page); // axe state 3

  await dialog.getByLabel("Title").fill("Clean Code");
  await dialog.getByLabel("Author").fill("Robert C. Martin");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(bookTitles(page)).toHaveText(["Clean Code"]);
});

test("AS6 AS14 a network error shows the error and Try again; saving by hand still works", async ({
  page,
}) => {
  await mockOpenLibrary(page); // aborts every request
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("Title").fill("Clean Code");
  await dialog.getByLabel("Author").fill("Robert C. Martin");
  await dialog.getByLabel("ISBN").fill("9780132350884");

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  await expectNoA11yViolations(page); // axe state 2

  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(bookTitles(page)).toHaveText(["Clean Code"]);
});

test("AS7 a lookup with no answer after 10 seconds shows the error and Try again", async ({
  page,
}) => {
  // page.clock also fakes Date (the year rule); install it at the real time, in this test only.
  await page.clock.install({ time: Date.now() });
  const openLibrary = await mockOpenLibrary(page, () => {
    // Never answer: the request stays pending until the page aborts it.
  });
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("9780132350884");

  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText("Looking up…");
  await expect.poll(() => openLibrary.calls()).toBe(1);
  await page.clock.runFor(10_000);

  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("AS8 Try again after a failure fills the fields and removes the error", async ({
  page,
}) => {
  await mockOpenLibrary(page, async (route, call) => {
    if (call === 1) {
      await route.abort();
      return;
    }
    await fulfillJson(route, fixture("clean-code"));
  });
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("9780132350884");
  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);

  await dialog.getByRole("button", { name: "Try again" }).click();

  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  await expect(dialog.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: LOOKUP })).toBeFocused();
});

test("T020 FR-012 AS13 Try again with the keyboard keeps focus in the form while loading and after another failure", async ({
  page,
}) => {
  let releaseSecond: () => void = () => undefined;
  const secondArrived = new Promise<void>((arrived) => {
    void mockOpenLibrary(page, async (route, call) => {
      if (call === 2) {
        await new Promise<void>((release) => {
          releaseSecond = release;
          arrived();
        });
      }
      await route.abort();
    });
  });
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("9780132350884");
  await dialog.getByRole("button", { name: LOOKUP }).click();
  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);

  await dialog.getByRole("button", { name: "Try again" }).focus();
  await page.keyboard.press("Enter");

  await secondArrived;
  await expect(dialog.getByRole("status")).toHaveText("Looking up…");
  await expect(dialog.getByRole("button", { name: LOOKUP })).toBeFocused();
  releaseSecond();
  await expect(dialog.getByRole("status")).toHaveText(UNREACHABLE);
  await expect(dialog.getByRole("button", { name: LOOKUP })).toBeFocused();
});

test("AS13 works with the keyboard only and keeps focus on the lookup button", async ({
  page,
}) => {
  let answer: () => void = () => undefined;
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await mockOpenLibrary(page, async (route) => {
    await answered;
    await fulfillJson(route, fixture("clean-code"));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Add book" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await expect(dialog.getByLabel("Title")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("ISBN")).toBeFocused();
  await page.keyboard.type("9780132350884");

  await page.keyboard.press("Tab");
  const lookup = dialog.getByRole("button", { name: LOOKUP });
  await expect(lookup).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(dialog.getByRole("status")).toHaveText("Looking up…");
  await expect(lookup).toHaveAttribute("aria-disabled", "true");
  await expect(lookup).toBeFocused();
  answer();
  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expect(dialog.getByLabel("Title")).toHaveValue("Clean Code");
  await expect(lookup).toBeFocused();

  // DOM order: ISBN, lookup button, status (not focusable), then the year field.
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel(YEAR)).toBeFocused();
});

test("edge case Very long title: long values fit a 320px screen without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await mockOpenLibrary(page, (route) => fulfillJson(route, fixture("many-authors")));
  await page.goto("/");
  const dialog = await openAddForm(page);
  await dialog.getByLabel("ISBN").fill("9780596007126");

  await dialog.getByRole("button", { name: LOOKUP }).click();

  await expect(dialog.getByRole("status")).toHaveText(FILLED);
  await expect(dialog.getByLabel("Author")).toHaveValue(
    "First Author, Second Author, Third Author",
  );
  await expect(dialog.getByLabel("Title")).toHaveValue(/^A Deliberately Very Long/);
  await expectNoHorizontalScroll(page);
});
