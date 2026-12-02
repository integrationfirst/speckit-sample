# Quickstart: Validate "Find a Book on Open Library by Title or Author"

**Feature**: `005-open-library-title-search` | **Plan**: [plan.md](./plan.md)

## Prerequisites

- Node.js `>=22.12`, dependencies installed with `npm ci`.
- Playwright Chromium installed (`npx playwright install chromium`) for §2.
- Behaviour and copy are defined in [contracts/search-ui.md](./contracts/search-ui.md); module
  signatures in [contracts/search-modules.md](./contracts/search-modules.md); types and state
  transitions in [data-model.md](./data-model.md).

## 1. Quality gate (FR-014, SC-006)

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:e2e
npm run build
```

Expected: all five exit 0. Existing 001–004 tests pass unchanged (the `fetchJson` refactor must not
change any `lookupIsbn` test).

## 2. Automated scenarios (offline)

```bash
npx vitest run src/catalog/openLibrarySearch.test.ts src/catalog/useOpenLibrarySearch.test.tsx \
  src/features/catalog/OpenLibrarySearch.test.tsx src/features/catalog/BookFormDialog.test.tsx
npx playwright test tests/e2e/catalog-open-library-search.spec.ts
```

Expected: every test passes, and each acceptance scenario AS1–AS15 is named in at least one test
title (see the traceability table in [plan.md](./plan.md)). No request leaves the machine: the e2e
spec routes `openlibrary.org` and `covers.openlibrary.org`, aborting anything unrouted.

## 3. Manual check against the real service (optional, not part of the gate)

```bash
npm run dev
```

In the browser, with DevTools → Network open:

| Step | Expected |
|------|----------|
| **Add book** → **Search Open Library** | Search input "Title or author" appears with focus |
| Type `re` | No request to `search.json` |
| Type `refactoring fowler` quickly, then pause | Exactly one `search.json?q=refactoring+fowler&fields=…&limit=10` request; up to 10 results with covers or placeholders; status reads "N results" |
| Tab to a result, press Enter | Title and Author filled; ISBN filled; one `/api/books?bibkeys=ISBN:…` request; Year filled when the edition has a date; results hidden, query kept; nothing in the catalog yet |
| Choose **Save** | Book appears in the list (cover from 004 if the edition has one) |
| Search `zzzzqqqqxxxx` | "No books found on Open Library" |
| DevTools → Offline, search again | "Couldn't reach Open Library."; typed fields kept |
| Resize to 320 px with results showing | No horizontal scrollbar |

Also confirms the live service still answers CORS requests and the field list (plan "Post-design
notes", risk 1).
