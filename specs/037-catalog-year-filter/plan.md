# Implementation Plan: Filter the Catalog by Publication Year

**Branch**: `037-catalog-year-filter` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/037-catalog-year-filter/spec.md` (GitHub story #37, epic #35)

## Summary

Add a **Year** filter (fieldset with **From** / **To** native selects and an **Include books with
unknown year** checkbox) under the catalog search. Options are the catalog's distinct years,
ascending, recomputed from `books` every render; out-of-range options are `disabled` so an
impossible range cannot be chosen. The rules live as pure functions beside `filterBooks` in
`src/catalog/catalog.ts` (`yearOptions`, `isYearRangeActive`, `normalizeYearRange`,
`filterBooksByYear`). `CatalogPage` holds a `YearRange` in local state, normalises it against the
current options during render (clearing any end whose year vanished, FR-009/FR-010), and lists
`filterBooksByYear(filterBooks(sortBooks(books), query), range)`. A new presentational
`YearFilter` component renders the controls. No storage change, no change to `useCatalog`,
`BookList` or `SearchField`, no new dependency.

## Technical Context

**Language/Version**: TypeScript 6.x (strict, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), Node.js `>=22.12`

**Primary Dependencies**: Runtime `react`, `react-dom` 19.x only (unchanged). Build: Vite 8, Tailwind CSS v4

**Storage**: Browser `localStorage`, version 2 envelope (unchanged); the year selection is view state and never stored

**Testing**: Vitest 5 + jsdom + React Testing Library + jest-dom; Playwright (Chromium) + `@axe-core/playwright`

**Target Platform**: Evergreen desktop and mobile browsers; static build

**Project Type**: Single-page web app (frontend only, single project at repository root)

**Performance Goals**: List and options update in the same render as the change (SC-002/SC-003); O(n log n) per render for a few hundred books, same budget as the existing search (feature 002 SC-003: 200 books < 0.5 s)

**Constraints**: No new dependency, WCAG 2.1 AA, keyboard-only operable, no horizontal scroll from 320 px, Tailwind utilities only, existing behaviour and tests unchanged

**Scale/Scope**: 1 story / 13 acceptance scenarios + 8 edge cases; 2 changed source modules (`catalog.ts`, `types.ts`), 1 changed component (`CatalogPage.tsx`), 1 new component (`YearFilter.tsx`); 1 new e2e spec

All Technical Context items are resolved; see [research.md](./research.md) (R-01…R-08).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc` clean | PASS: `YearRange` uses `number \| null`; select values parsed explicitly (`"" → null`, else `Number`) | PASS |
| II. Test-First | Tests first, seen failing; RTL by role/label/text; Playwright e2e + a11y; every scenario → ≥ 1 test | PASS: traceability table below maps all 13 scenarios; `tasks.md` must order each test before its code | PASS |
| III. Tooling Contract | Five scripts unchanged, non-interactive | PASS: no script changes | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, AA, Tailwind only, 320 px, axe per page | PASS: `fieldset`/`legend`, labelled native `select`s and checkbox, `disabled` options, focus ring as `SearchField`, `flex-wrap` layout; axe with range set ([UI contract](./contracts/year-filter-ui.md)) | PASS |
| V. Simplicity | Small components, justified deps, local state, YAGNI | PASS: one presentational component; state local to `CatalogPage`; no disclosure toggle, no persistence, no new empty-state message (R-03, R-06) | PASS |
| Stack & Constraints | npm + lock file, no secrets, config via env | PASS: no package changes | PASS |
| Workflow | One PR per story | PASS: single story → single PR | PASS |

**Runtime dependency justification (Principle V)**: none added.

**Security note**: no user text reaches the new controls; option values are numbers produced from
stored books and rendered as text by React.

### Acceptance-scenario traceability

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/catalog-year-filter.spec.ts`). Names are
proposals; `tasks.md`/implementation may refine them.

| Scenario | Unit / component | E2E |
|----------|------------------|-----|
| AS1 options are exactly the distinct years, ascending | `catalog.test.ts › yearOptions › AS1 returns 1994, 2008, 2017, 2018, 2019 for the sample books`; `YearFilter.test.tsx › AS1 From and To list Any then each year` | `AS1 From and To offer exactly the catalog's years` |
| AS2 only From = 2008 | `catalog.test.ts › filterBooksByYear › AS2 from only keeps year ≥ from` | `AS2 AS3 AS4 choosing From and/or To narrows the list` |
| AS3 only To = 2008 | `… › AS3 to only keeps year ≤ to` | same |
| AS4 From 2008, To 2017 | `… › AS4 both ends inclusive` | same |
| AS5 unknown year hidden, shown with checkbox | `… › AS5 hides unknown years unless includeUnknown` | `AS5 unknown-year book hidden while a range is set and shown with the option` |
| AS6 no range → every book | `… › AS6 an inactive range keeps every book, ignoring includeUnknown` | covered by AS1 (initial list of 6) |
| AS7 impossible range options disabled | `YearFilter.test.tsx › AS7 To options before From and From options after To are disabled` | `AS7 options outside the range are disabled` |
| AS8 combined with search | `CatalogPage.test.tsx › story #37 AS8 lists only books matching both search and year` | `AS8 year range and search combine` |
| AS9 edited year appears in options | `catalog.test.ts › yearOptions › AS9 includes a new year in order`; `CatalogPage.test.tsx › story #37 AS9 editing a year to 2001 adds it to the options` | `AS9 editing a book's year updates the options` |
| AS10 deleted year clears that end, other kept | `catalog.test.ts › normalizeYearRange › AS10 clears a missing end and keeps the other`; `CatalogPage.test.tsx › story #37 AS10 deleting the only 1994 book resets From to Any and keeps To` | `AS10 deleting the only book of the From year clears From` |
| AS11 no dated books → filter hidden | `normalizeYearRange › AS11 clears both ends for empty options`; `CatalogPage.test.tsx › story #37 AS11 no Year group when no book has a year` | `AS11 Year filter is hidden when no book has a year` |
| AS12 order kept, storage unchanged | `filterBooksByYear › AS12 keeps input order and does not mutate input` | `AS12 filtering keeps order and leaves the stored catalog unchanged` |
| AS13 keyboard, labels, focus, axe, 320 px | `YearFilter.test.tsx › AS13 controls are labelled` | `AS13 keyboard-only at 320 px with a range set passes axe and does not scroll horizontally` |

Edge cases (unit unless noted): single distinct year; From = To; selected year edited away
(`CatalogPage.test.tsx`); both selected years disappear; last dated book removed (`CatalogPage.test.tsx`);
include unknown with no range; search + year empty state (`CatalogPage.test.tsx`, existing message);
added book outside the range appears in options but not in the list (`CatalogPage.test.tsx`).

Existing tests that change: none expected. The new controls sit after Add book in Tab order, so
existing keyboard flows that Tab from the search box to Add book are unaffected; `tasks.md` must
re-run `catalog-*.spec.ts` to confirm.

## Project Structure

### Documentation (this feature)

```text
specs/037-catalog-year-filter/
├── plan.md                       # This file
├── research.md                   # Phase 0: decisions R-01…R-08
├── data-model.md                 # Phase 1: YearRange, year options, filtering rule, transitions
├── quickstart.md                 # Phase 1: validation guide
├── contracts/
│   ├── year-filter-modules.md    # Module contract: pure functions, YearFilter props, CatalogPage wiring
│   └── year-filter-ui.md         # UI contract: roles/names, behaviour, a11y and layout
├── checklists/requirements.md    # From /speckit-specify
└── tasks.md                      # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── catalog/
│   ├── types.ts                                   # CHANGED: + YearRange
│   └── catalog.ts / catalog.test.ts               # CHANGED: + NO_YEAR_RANGE, yearOptions, isYearRangeActive, normalizeYearRange, filterBooksByYear
└── features/catalog/
    ├── YearFilter.tsx / YearFilter.test.tsx       # NEW: fieldset with From/To selects + unknown-year checkbox
    └── CatalogPage.tsx / CatalogPage.test.tsx     # CHANGED: yearRange state, render-time normalisation, renders YearFilter, chained filters
tests/
└── e2e/
    └── catalog-year-filter.spec.ts                # NEW: AS1–AS13 user-visible scenarios
```

**Structure Decision**: Keep the single-project layout of features 001–019. Pure rules join the
existing catalog logic module; the new UI is one presentational component in `features/catalog`,
wired by `CatalogPage`, which already owns the search query. Existing e2e helpers
(`seedCatalog`, `makeBooks`, `readStored`, `expectNoA11yViolations`, `expectNoHorizontalScroll`)
are reused; no fixtures needed.

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- Constitution re-check after Phase 1 passes on every row (table above).
- Risk 1: render-time `setYearRange` loops. Mitigation: `normalizeYearRange` returns the same
  reference when nothing changes, so the second render is stable; covered by the AS10/AS11 tests.
- Risk 2: label collision — "From"/"To" with `getByLabel` could match other fields. Mitigation:
  tests use `exact: true` and/or scope to `getByRole("group", { name: "Year" })`; no dialog is open
  while filtering.
- Risk 3: keyboard selection of a closed `<select>` differs by platform. Mitigation: e2e runs on
  Chromium only (existing config); R-08 documents the key sequence.
- Risk 4: the "No books match “…”" status quotes only the search text. Safe because a year range
  alone always matches ≥ 1 book (R-06).
