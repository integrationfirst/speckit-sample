import { expect, test, type Page } from "@playwright/test";
import {
  expectNoA11yViolations,
  seedCatalog,
  validIsbn13,
} from "./helpers/catalog";

function bookTitles(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 3 });
}

async function openRemove(page: Page, title: string) {
  await page.getByRole("button", { name: `Remove ${title}` }).click();
  const dialog = page.getByRole("dialog", { name: "Remove book?" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("US5-AS1 the confirmation names the book and takes focus", async ({ page }) => {
  await page.goto("/");

  const dialog = await openRemove(page, "Clean Code");

  await expect(dialog).toContainText(
    "Remove “Clean Code” by Robert C. Martin from the catalog?",
  );
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expectNoA11yViolations(page);
});

test("US5-AS2 confirming removes the book for good", async ({ page }) => {
  await page.goto("/");
  const dialog = await openRemove(page, "Clean Code");

  await dialog.getByRole("button", { name: "Remove" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Books (5)" })).toBeFocused();
  await expect(bookTitles(page)).not.toContainText(["Clean Code"]);

  await page.reload();
  await expect(bookTitles(page)).toHaveCount(5);
  await expect(page.getByRole("heading", { level: 3, name: "Clean Code" })).toHaveCount(0);
});

test("US5-AS3 Escape keeps the book and returns focus to its Remove button", async ({
  page,
}) => {
  await page.goto("/");
  await openRemove(page, "Clean Code");

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove Clean Code" })).toBeFocused();
  await expect(bookTitles(page)).toHaveCount(6);
});

test("US5-AS4 removing the only book leaves an empty catalog after reload", async ({
  page,
}) => {
  await seedCatalog(page, [
    { id: "only", title: "Only Book", author: "Someone", isbn: validIsbn13(5), year: null, copies: 1 },
  ]);
  await page.goto("/");
  const dialog = await openRemove(page, "Only Book");

  await dialog.getByRole("button", { name: "Remove" }).click();

  await expect(page.getByText("The catalog has no books yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("The catalog has no books yet.")).toBeVisible();
});

test("the page behind an open confirmation cannot be used", async ({ page }) => {
  await page.goto("/");
  await openRemove(page, "Clean Code");

  await expect(
    page.getByRole("button", { name: "Add book" }).click({ timeout: 1000 }),
  ).rejects.toThrow();
  await expect(page.getByRole("dialog")).toHaveCount(1);
});
