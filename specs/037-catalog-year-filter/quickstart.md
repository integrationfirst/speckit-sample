# Quickstart: Validate the Year Filter

**Feature**: `specs/037-catalog-year-filter`. Contracts: [modules](./contracts/year-filter-modules.md),
[UI](./contracts/year-filter-ui.md). Data rules: [data-model.md](./data-model.md).

## Prerequisites

- Node.js `>=22.12`, dependencies installed with `npm ci`.
- Playwright Chromium installed (`npx playwright install chromium`) for the e2e suite.

## Automated gates (SC-006)

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:e2e
npm run build
```

All five must exit 0. Focused runs while developing:

```bash
npx vitest run src/catalog/catalog.test.ts src/features/catalog/YearFilter.test.tsx src/features/catalog/CatalogPage.test.tsx
npx playwright test tests/e2e/catalog-year-filter.spec.ts
```

## Manual check (sample catalog)

Start with `npm run dev`, open the app in a fresh profile (or clear the `library-catalog` key in
localStorage) so the six sample books load.

| Step | Expected |
|------|----------|
| Open **From** | Any, 1994, 2008, 2017, 2018, 2019 |
| From = 2008 | Clean Code, Effective Java, Refactoring, The Pragmatic Programmer |
| From = Any, To = 2008 | Clean Code, Design Patterns |
| From = 2008, To = 2017 | Clean Code, Effective Java |
| Tick **Include books with unknown year** | The Mythical Man-Month also listed |
| From = 2017, open **To** | 1994 and 2008 greyed out, cannot be chosen |
| Type `java` in search with From = 2008, To = 2017 | Effective Java only |
| Type `zzz` in search | "No books match “zzz”." |
| Clear search; set From = 1994; delete Design Patterns | 1994 gone from options, From back to Any, To kept |
| Edit Effective Java's year to 2001 | Options become Any, 2001, 2008, 2018, 2019 in both lists (2017 gone) |
| Clear all filters | All books listed in title order; reload shows the same stored catalog |
| Resize to 320 px, Tab through the filter | Each control reachable with visible focus; no horizontal scroll |

## Hidden-filter check

Seed a catalog where every book has `year: null` (e2e helper `seedCatalog(page, makeBooks(3))`) —
the **Year** group is not shown and every book is listed.
