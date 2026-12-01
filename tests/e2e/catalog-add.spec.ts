import { expect, test, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  expectNoHorizontalScroll,
} from "./helpers/catalog";

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

async function openAddFormWithKeyboard(page: Page) {
  await page.getByRole("button", { name: "Add book" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add book" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Title")).toBeFocused();
  return dialog;
}

test("US2-AS1 adds a book with the keyboard; it is sorted and survives a reload", async ({
  page,
}) => {
  await page.goto("/");
  await openAddFormWithKeyboard(page);

  await page.keyboard.type("Domain-Driven Design");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Eric Evans");
  await page.keyboard.press("Tab");
  await page.keyboard.type("978-0-321-12521-7");
  // Story #16 put "Look up on Open Library" between ISBN and year in the tab order.
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Look up on Open Library" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.type("2003");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("2");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add book" })).toBeFocused();
  await expect(bookTitles(page).nth(2)).toHaveText("Domain-Driven Design");

  await page.reload();
  await expect(bookTitles(page).nth(2)).toHaveText("Domain-Driven Design");
  await expect(bookTitles(page)).toHaveCount(7);
});

test("US2-AS4 blocks an ISBN that already exists", async ({ page }) => {
  await page.goto("/");
  const dialog = await openAddFormWithKeyboard(page);

  await dialog.getByLabel("Title").fill("Another Java Book");
  await dialog.getByLabel("Author").fill("Someone");
  await dialog.getByLabel("ISBN").fill("9780134685991");
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(dialog.getByText("A book with this ISBN already exists.")).toBeVisible();
  await expect(dialog.getByLabel("ISBN")).toBeFocused();
  await expect(bookTitles(page)).toHaveCount(6);
});

test("US2-AS7 shows every error at once, focuses the first and passes the axe scan", async ({
  page,
}) => {
  await page.goto("/");
  const dialog = await openAddFormWithKeyboard(page);
  await expectNoA11yViolations(page);

  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(dialog.getByText("Enter a title.")).toBeVisible();
  await expect(dialog.getByText("Enter an author.")).toBeVisible();
  await expect(dialog.getByText("Enter a valid ISBN-10 or ISBN-13.")).toBeVisible();
  await expect(dialog.getByLabel("Title")).toBeFocused();
  await expectNoA11yViolations(page);
});

test("US2-AS8 Escape closes the form without saving and returns focus", async ({
  page,
}) => {
  await page.goto("/");
  await openAddFormWithKeyboard(page);
  await page.keyboard.type("Half done");

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add book" })).toBeFocused();
  await expect(bookTitles(page)).toHaveCount(6);
});

test("the add form fits a 320px screen without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/");
  const dialog = await openAddFormWithKeyboard(page);

  await expectNoHorizontalScroll(page);
  const save = dialog.getByRole("button", { name: "Save" });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
});
