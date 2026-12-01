import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./helpers/catalog";

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

function bookItem(page: Page, title: string) {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 3, name: title }) });
}

test("US4-AS1 the edit form opens prefilled with focus in Title", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Edit Refactoring" }).click();

  const dialog = page.getByRole("dialog", { name: "Edit Refactoring" });
  await expect(dialog.getByLabel("Title")).toHaveValue("Refactoring");
  await expect(dialog.getByLabel("Author")).toHaveValue("Martin Fowler");
  await expect(dialog.getByLabel("ISBN")).toHaveValue("978-0-13-475759-9");
  await expect(dialog.getByLabel("Publication year (optional)")).toHaveValue("2018");
  await expect(dialog.getByLabel("Copies")).toHaveValue("1");
  await expect(dialog.getByLabel("Title")).toBeFocused();
  await expectNoA11yViolations(page);
});

test("US4-AS2 a saved edit is re-sorted and survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Refactoring" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit Refactoring" });

  await dialog.getByLabel("Title").fill("Agile Refactoring");
  await dialog.getByLabel("Copies").fill("5");
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bookTitles(page).first()).toHaveText("Agile Refactoring");
  await expect(
    page.getByRole("button", { name: "Edit Agile Refactoring" }),
  ).toBeFocused();

  await page.reload();
  await expect(bookTitles(page).first()).toHaveText("Agile Refactoring");
  await expect(bookItem(page, "Agile Refactoring")).toContainText("5");
});

test("US4-AS5 Escape cancels the edit and returns focus to its Edit button", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit Refactoring" }).click();
  await page.keyboard.type("Changed");

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Refactoring" })).toBeFocused();
  await expect(bookItem(page, "Refactoring")).toHaveCount(1);
});
