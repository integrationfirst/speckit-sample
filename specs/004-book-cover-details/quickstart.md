# Quickstart: Validate Covers and Extra Book Details

**Feature**: `004-book-cover-details` | **Plan**: [plan.md](./plan.md)

## Prerequisites

- Node.js `>=22.12`, `npm ci` done, Playwright Chromium installed (`npx playwright install chromium`).
- Branch `004-book-cover-details`.

## 1. Quality gate (all five must pass)

```bash
npm run typecheck && npm run lint && npm run test:unit && npm run test:e2e && npm run build
```

Expected: zero type errors, zero lint warnings, all Vitest and Playwright tests green. Tests never
contact `openlibrary.org` or `covers.openlibrary.org` (both are intercepted; see
[research R-11](./research.md#r-11-testing-without-real-covers-or-open-library)).

Focused runs:

```bash
npx vitest run src/catalog/openLibrary.test.ts src/catalog/storage.test.ts src/features/catalog
npx playwright test tests/e2e/catalog-details.spec.ts
```

## 2. Automated scenarios (what the new e2e spec proves)

`tests/e2e/catalog-details.spec.ts`, with `mockOpenLibrary` answering `full-details.json` and
`mockCovers` serving a test PNG:

| Check | Expected |
|-------|----------|
| Look up and save `9780132350884` | List shows `img` "Cover of Clean Code" and the "Data from Open Library" link |
| Open **Details for Clean Code** with the keyboard | Dialog "Clean Code"; focus on Close; subtitle, Author, Publisher "Prentice Hall, Pearson Education", Publish date "July 2008", Pages, exactly 5 subjects, ISBN, Copies, "View on Open Library" → `https://openlibrary.org/books/OL…M` |
| Escape | Dialog closed; focus on **Details for Clean Code** |
| Reload | Same cover and details; stored envelope has `"version": 2` |
| Covers mocked to fail | Placeholders only, no `img` left broken (`expectNoBrokenImages`) |
| Book added by hand | Placeholder; details show only Author, Year (if any), ISBN, Copies; no Open Library links |
| `seedCatalog` (v1) then reload | All books listed with placeholders; storage still `version: 1`; after one edit, `version: 2` with every book |
| 320 × 640 viewport, list and open details | No horizontal scroll |
| axe on list with covers, and on open details | No violations |

## 3. Manual check against the live service (optional)

```bash
npm run dev
```

1. Open the printed URL, choose **Add book**, enter ISBN `9780132350884`, choose
   **Look up on Open Library**, then **Save**.
2. Expected: a small cover appears beside "Clean Code" and "Data from Open Library" appears under
   the list.
3. Choose **Details**: medium cover, the extra fields and "View on Open Library" (opens the
   book's page on openlibrary.org).
4. In DevTools → Application → Local Storage, `library-catalog` has `"version":2` and a numeric
   `coverId`, no image data.
5. Add a book by hand (any valid ISBN, no lookup): placeholder in the list, no Open Library links
   in its details.

If the live record no longer has a cover or subjects, the app shows the placeholder or omits the
row; refresh `tests/fixtures/open-library/full-details.json` only if the response *shape* changed.

## 4. Upgrade check (manual)

In DevTools console before loading the app:

```js
localStorage.setItem("library-catalog", JSON.stringify({ version: 1, books: [
  { id: "a", title: "Old Book", author: "A. Author", isbn: "9780132350884", year: 2008, copies: 1 } ] }));
```

Reload: "Old Book" is listed with a placeholder (not the sample books). Edit its copies and save:
the stored value now has `"version":2`.
