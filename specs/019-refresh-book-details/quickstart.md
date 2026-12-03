# Quickstart: Validate "Refresh an Existing Book from Open Library"

**Feature**: `specs/019-refresh-book-details` | See [contracts/refresh-ui.md](./contracts/refresh-ui.md)
and [data-model.md](./data-model.md) for expected behaviour.

## 1. Prerequisites

- Node.js `>=22.12`, dependencies installed: `npm ci`
- Playwright browser installed: `npx playwright install chromium`

## 2. Automated gate (all must pass)

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:e2e
npm run build
```

Focused runs while implementing:

```bash
npx vitest run src/catalog/useCatalog.test.tsx src/features/catalog/BookFormDialog.test.tsx src/features/catalog/CatalogPage.test.tsx
npx playwright test tests/e2e/catalog-refresh.spec.ts
```

Expected: every AS1–AS11 test in the plan's traceability table passes; no request reaches the real
`openlibrary.org` or `covers.openlibrary.org` (all routes are mocked or aborted).

## 3. Manual check (live Open Library, optional)

1. `npm run dev`, open the printed URL. Clear site storage first so the sample books load.
2. Choose **Edit** on "Clean Code". Expect a **Look up on Open Library** button next to ISBN.
3. Choose it. Expect "Looking up…", then "Details filled in from Open Library"; Title/Author/Year
   filled; ISBN still `978-0-13-235088-4`; Copies unchanged.
4. Choose **Cancel**. Open **Details** for "Clean Code": still no cover or extras.
5. Edit again, look up, **Save**. Expect a small cover in the list; **Details** shows cover, subtitle,
   publisher, publish date, pages, subjects, "View on Open Library" and the credit. Reload: unchanged.
6. Edit, change ISBN to `12345`, look up: "Enter a valid ISBN-10 or ISBN-13.", no request (DevTools Network).
7. Edit, change ISBN to another sample book's ISBN (e.g. `0-201-63361-2`), **Save**: duplicate-ISBN
   message, nothing saved.
8. DevTools → Network → Offline, edit, look up: "Couldn't reach Open Library." + **Try again**;
   **Cancel** leaves the book unchanged.
9. Repeat step 5 with the keyboard only (Tab / Enter / Escape) and at 320 px width: no horizontal
   scroll, visible focus throughout.
