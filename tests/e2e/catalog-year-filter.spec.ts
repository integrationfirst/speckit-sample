import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
  makeBooks,
  readStored,
  seedCatalog,
} from "./helpers/catalog";

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

function searchBox(page: Page) {
  return page.getByRole("searchbox", { name: "Search by title or author" });
}

function yearGroup(page: Page) {
  return page.getByRole("group", { name: "Year" });
}

function fromSelect(page: Page) {
  return yearGroup(page).getByLabel("From", { exact: true });
}

function toSelect(page: Page) {
  return yearGroup(page).getByLabel("To", { exact: true });
}

function unknownCheckbox(page: Page) {
  return page.getByRole("checkbox", { name: "Include books with unknown year" });
}

function options(select: Locator) {
  return select.getByRole("option");
}

async function editYear(page: Page, title: string, year: string) {
  await page.getByRole("button", { name: `Edit ${title}` }).click();
  const dialog = page.getByRole("dialog", { name: `Edit ${title}` });
  await dialog.getByLabel("Publication year (optional)").fill(year);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function expectFocusVisible(locator: Locator) {
  await expect(locator).toBeFocused();
  const outline = await locator.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe("none");
}

const ALL_OPTIONS = ["Any", "1994", "2008", "2017", "2018", "2019"];

test("AS1 From and To offer exactly the catalog's years", async ({ page }) => {
  await page.goto("/");

  await expect(options(fromSelect(page))).toHaveText(ALL_OPTIONS);
  await expect(options(toSelect(page))).toHaveText(ALL_OPTIONS);
  await expect(fromSelect(page)).toHaveValue("");
  await expect(toSelect(page)).toHaveValue("");
  await expect(bookTitles(page)).toHaveCount(6);
});

test("AS2 AS3 AS4 choosing From and/or To narrows the list", async ({ page }) => {
  await page.goto("/");

  await fromSelect(page).selectOption("2008");
  await expect(bookTitles(page)).toHaveText([
    "Clean Code",
    "Effective Java",
    "Refactoring",
    "The Pragmatic Programmer",
  ]);

  await fromSelect(page).selectOption("");
  await toSelect(page).selectOption("2008");
  await expect(bookTitles(page)).toHaveText(["Clean Code", "Design Patterns"]);

  await fromSelect(page).selectOption("2008");
  await toSelect(page).selectOption("2017");
  await expect(bookTitles(page)).toHaveText(["Clean Code", "Effective Java"]);
});

test("AS5 unknown-year book hidden while a range is set and shown with the option", async ({
  page,
}) => {
  await page.goto("/");
  await expect(bookTitles(page)).toContainText(["The Mythical Man-Month"]);

  await fromSelect(page).selectOption("2008");
  await toSelect(page).selectOption("2017");
  await expect(bookTitles(page)).not.toContainText(["The Mythical Man-Month"]);

  await unknownCheckbox(page).check();
  await expect(bookTitles(page)).toHaveText([
    "Clean Code",
    "Effective Java",
    "The Mythical Man-Month",
  ]);
});

test("AS7 options outside the range are disabled", async ({ page }) => {
  await page.goto("/");

  await fromSelect(page).selectOption("2017");
  for (const year of ["1994", "2008"]) {
    await expect(toSelect(page).getByRole("option", { name: year })).toBeDisabled();
  }
  for (const year of ["2017", "2018", "2019"]) {
    await expect(toSelect(page).getByRole("option", { name: year })).toBeEnabled();
  }

  await fromSelect(page).selectOption("");
  await toSelect(page).selectOption("2008");
  for (const year of ["2017", "2018", "2019"]) {
    await expect(fromSelect(page).getByRole("option", { name: year })).toBeDisabled();
  }
  for (const year of ["1994", "2008"]) {
    await expect(fromSelect(page).getByRole("option", { name: year })).toBeEnabled();
  }
});

test("AS8 year range and search combine", async ({ page }) => {
  await page.goto("/");
  await fromSelect(page).selectOption("2008");
  await toSelect(page).selectOption("2017");

  await searchBox(page).fill("java");

  await expect(bookTitles(page)).toHaveText(["Effective Java"]);
});

test("AS9 editing a book's year updates the options", async ({ page }) => {
  await page.goto("/");

  await editYear(page, "Effective Java", "2001");

  const expected = ["Any", "1994", "2001", "2008", "2018", "2019"];
  await expect(options(fromSelect(page))).toHaveText(expected);
  await expect(options(toSelect(page))).toHaveText(expected);
});

test("AS10 deleting the only book of the From year clears From", async ({ page }) => {
  await page.goto("/");
  await fromSelect(page).selectOption("1994");
  await toSelect(page).selectOption("2018");

  await page.getByRole("button", { name: "Remove Design Patterns" }).click();
  await page
    .getByRole("dialog", { name: "Remove book?" })
    .getByRole("button", { name: "Remove" })
    .click();

  await expect(options(fromSelect(page))).toHaveText([
    "Any",
    "2008",
    "2017",
    "2018",
    "2019",
  ]);
  await expect(fromSelect(page)).toHaveValue("");
  await expect(toSelect(page)).toHaveValue("2018");
  await expect(bookTitles(page)).toHaveText(["Clean Code", "Effective Java", "Refactoring"]);
});

test("AS11 Year filter is hidden when no book has a year", async ({ page }) => {
  await seedCatalog(page, makeBooks(3));
  await page.goto("/");

  await expect(bookTitles(page)).toHaveCount(3);
  await expect(yearGroup(page)).toHaveCount(0);
});

test("AS12 filtering keeps order and leaves the stored catalog unchanged", async ({
  page,
}) => {
  await seedCatalog(page, [
    { id: "a", title: "Alpha", author: "A", isbn: "9780132350884", year: 2019, copies: 1 },
    { id: "b", title: "Beta", author: "B", isbn: "9780134685991", year: 1994, copies: 1 },
    { id: "c", title: "Gamma", author: "C", isbn: "9780134757599", year: 2008, copies: 1 },
    { id: "d", title: "Delta", author: "D", isbn: "9780201633610", year: null, copies: 1 },
  ]);
  await page.goto("/");
  const before = await readStored(page);

  await fromSelect(page).selectOption("2008");
  await expect(bookTitles(page)).toHaveText(["Alpha", "Gamma"]);
  await unknownCheckbox(page).check();
  await expect(bookTitles(page)).toHaveText(["Alpha", "Delta", "Gamma"]);
  expect(await readStored(page)).toEqual(before);

  await unknownCheckbox(page).uncheck();
  await fromSelect(page).selectOption("");
  await expect(bookTitles(page)).toHaveText(["Alpha", "Beta", "Delta", "Gamma"]);
  expect(await readStored(page)).toEqual(before);
});

test("AS13 keyboard-only at 320 px with a range set passes axe and does not scroll horizontally", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");

  const from = fromSelect(page);
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if (await from.evaluate((el) => el === document.activeElement)) {
      break;
    }
  }
  await expectFocusVisible(from);
  // Any → 1994 → 2008
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(from).toHaveValue("2008");

  await page.keyboard.press("Tab");
  const to = toSelect(page);
  await expectFocusVisible(to);
  // Any → 2008 (1994 is disabled and skipped) → 2017
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(to).toHaveValue("2017");
  await expect(bookTitles(page)).toHaveText(["Clean Code", "Effective Java"]);

  await page.keyboard.press("Tab");
  await expectFocusVisible(unknownCheckbox(page));
  await page.keyboard.press("Space");
  await expect(unknownCheckbox(page)).toBeChecked();
  await expect(bookTitles(page)).toHaveText([
    "Clean Code",
    "Effective Java",
    "The Mythical Man-Month",
  ]);

  await expectNoA11yViolations(page);
  await expectNoHorizontalScroll(page);
});
