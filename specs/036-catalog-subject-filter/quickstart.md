# Quickstart: validate the subject filter

**Feature**: `specs/036-catalog-subject-filter`

## Prerequisites

- Node.js `>=22.12` (see `.nvmrc`), `npm ci`
- Playwright browsers installed once: `npx playwright install chromium`

## Automated validation (the quality gate, FR-013)

```bash
npm run typecheck
npm run lint
npm run test:unit      # catalog.test.ts, SubjectFilter.test.tsx, CatalogPage.test.tsx
npm run test:e2e       # includes tests/e2e/catalog-subject-filter.spec.ts
npm run build
```

All five must exit 0. No test contacts the real Open Library (fixtures in
`tests/fixtures/open-library/`).

Focused runs while developing:

```bash
npx vitest run src/catalog/catalog.test.ts src/features/catalog/SubjectFilter.test.tsx
npx playwright test tests/e2e/catalog-subject-filter.spec.ts
```

## Manual walkthrough (`npm run dev`)

1. **Hint (AS8)**: clear site data and open the app. Only sample books show; there is no Subject
   filter and the hint "Subjects come from looking a book up on Open Library." is visible.
2. **Options appear (AS6, AS1)**: Add book → ISBN of a book with subjects → Look up on Open
   Library → Save. The Subject filter appears without a reload; open it and check that its options
   are the book's subjects, A–Z, each "(1)".
3. **Grouping (AS4–AS5)**: in DevTools, edit `localStorage["library-catalog"]` so two books carry
   "Software engineering" and "software engineering " respectively; reload. One option
   "Software engineering (2)".
4. **Filter + search (AS2, AS3, AS9)**: check two subjects → only books with either remain, in title
   order; type search text → only books matching both; Clear subjects → all books matching the text.
5. **Pruning (AS7)**: select a subject held by one book, delete that book → option gone, selection
   gone, list shows the rest.
6. **Keyboard + 320 px (AS10, AS11)**: with DevTools at 320 px width, Tab to the summary, Enter,
   Tab/Space through checkboxes, Tab to Clear subjects, Enter → focus returns to the summary; no
   horizontal scrollbar at any step.

Expected behaviour details: [contracts/subject-filter-ui.md](./contracts/subject-filter-ui.md);
derivation rules: [data-model.md](./data-model.md).
