---

description: "Task list for Filter the Catalog by Publication Year"
---

# Tasks: Filter the Catalog by Publication Year

**Input**: Design documents from `specs/037-catalog-year-filter/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/year-filter-modules.md, contracts/year-filter-ui.md, quickstart.md

**Tests**: REQUIRED. Constitution Principle II (Test-First, non-negotiable) and plan.md's
acceptance-scenario traceability table require every scenario (AS1–AS13) to map to at least one
automated test, written and seen failing before the code it covers.

**Organization**: One user story (US1, P1). Single project at repository root (`src/`, `tests/`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story the task belongs to (US1)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm a green baseline; no new dependency, script or config is needed (plan.md).

- [X] T001 Run the five gates from `package.json` (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`) on the unchanged branch and record that all pass, so later failures are attributable to this feature

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared type that every test and implementation file in US1 imports.

- [X] T002 Add the exported `YearRange` interface to `src/catalog/types.ts` exactly as in `contracts/year-filter-modules.md`, with fields `YearRange.from`, `YearRange.to` and `YearRange.includeUnknown` as defined in `data-model.md` (YearRange); doc comments only, no runtime code, `Book` unchanged

**Checkpoint**: `npm run typecheck` passes; US1 tests can now be written against the type.

---

## Phase 3: User Story 1 - Filter the catalog by publication year (Priority: P1) 🎯 MVP

**Goal**: A **Year** fieldset (From / To selects listing only the catalog's years, plus
**Include books with unknown year**) under the catalog search narrows the list by an inclusive
year range, combines with the search, blocks impossible ranges, follows catalog changes and hides
itself when no book has a year.

**Independent Test**: Load the sample catalog, choose From/To years and check which books remain
listed, with and without search text and the unknown-year option (quickstart.md "Manual check");
automated: `npx vitest run src/catalog/catalog.test.ts src/features/catalog/YearFilter.test.tsx src/features/catalog/CatalogPage.test.tsx` and `npx playwright test tests/e2e/catalog-year-filter.spec.ts`.

### Tests for User Story 1 (write FIRST, see them FAIL) ⚠️

- [X] T003 [P] [US1] Add unit tests to `src/catalog/catalog.test.ts` for `NO_YEAR_RANGE`, `yearOptions`, `isYearRangeActive`, `normalizeYearRange` and `filterBooksByYear` (signatures and expected-values table in `contracts/year-filter-modules.md`; rule tables in `data-model.md` "Filtering rule" and "State transitions"), using `SAMPLE_BOOKS` from `src/catalog/sampleBooks.ts` passed through `sortBooks`. Cover: `yearOptions` AS1 (`[1994, 2008, 2017, 2018, 2019]`, nulls skipped, input not mutated), AS9 (a 2001 book is inserted in order), duplicates collapsed, single distinct year, empty when all years null; `isYearRangeActive` for each end set/unset; `normalizeYearRange` AS10 (missing end cleared, other kept), both ends missing, AS11 (empty options clear both ends, `includeUnknown` kept), and returns the **same reference** when nothing changes (identity assertion with `toBe`); `filterBooksByYear` AS2 (from only), AS3 (to only), AS4 (both, inclusive), From = To, AS5 (unknown hidden unless `includeUnknown`), AS6 (inactive range keeps all six, even with `includeUnknown: true`), AS12 (keeps input order, returns a new array, input not mutated)
- [X] T004 [P] [US1] Create `src/features/catalog/YearFilter.test.tsx` (RTL; locators from `contracts/year-filter-ui.md`: `getByRole("group", { name: "Year" })`, `getByLabelText("From", { exact: true })`, `getByLabelText("To", { exact: true })`, `getByRole("checkbox", { name: "Include books with unknown year" })`) covering: AS1 each select lists **Any** then each option year ascending with Any selected by default; AS7 with `value.from = 2017` the To options 1994 and 2008 are `disabled`, and with `value.to = 2008` the From options 2017, 2018, 2019 are `disabled` (the selected year itself stays enabled); choosing a year calls `onChange` once with the whole new `YearRange` (number, not string); choosing Any calls `onChange` with that end `null`; clicking the checkbox calls `onChange` with `includeUnknown` flipped; AS13 every control has a visible label and DOM/Tab order is From, To, checkbox
- [X] T005 [P] [US1] Add a `describe("story #37 year filter")` block to `src/features/catalog/CatalogPage.test.tsx` following the file's existing render/seed setup and helpers in `src/features/catalog/testActions.ts`, covering: Year group shown with the sample catalog and listing all six books initially (AS6); AS8 From 2008 + To 2017 + search `java` lists only Effective Java; AS9 editing a book's year to 2001 adds 2001 to both selects in order; AS10 with From = 1994 (and To = 2018), deleting Design Patterns removes 1994, From shows Any and To keeps 2018; edit-away edge case (editing the only book of the selected To year to another year resets To to Any); AS11 no Year group when every book has `year: null`, and the group disappears (every book listed) after the last dated book is made undated; search + year matching nothing shows the existing "No books match “…”" status; a book added with a year outside the range appears in the options but not in the list; "Books (n)" heading still shows the catalog total while filtered
- [X] T006 [P] [US1] Create `tests/e2e/catalog-year-filter.spec.ts` (Playwright; reuse `seedCatalog`, `makeBooks`, `readStored`, `expectNoA11yViolations`, `expectNoHorizontalScroll` from `tests/e2e/helpers/catalog.ts`; style as `tests/e2e/catalog-search.spec.ts`) with tests named per plan.md traceability: AS1 From and To offer exactly the catalog's years; AS2 AS3 AS4 choosing From and/or To narrows the list; AS5 unknown-year book hidden while a range is set and shown with the option; AS7 options outside the range are disabled; AS8 year range and search combine; AS9 editing a book's year updates the options; AS10 deleting the only book of the From year clears From; AS11 Year filter is hidden when no book has a year (`seedCatalog(page, makeBooks(3))`); AS12 filtering keeps order and leaves the stored catalog unchanged (compare `readStored` before/after, then clear filters); AS13 keyboard-only at 320 px with a range set passes axe and does not scroll horizontally (viewport 320 wide, reach controls with `Tab`, change selects with `ArrowDown`/`ArrowUp` on the focused closed select per research.md R-08, toggle checkbox with `Space`, assert focus visible, then `expectNoA11yViolations` with the checkbox on and `expectNoHorizontalScroll`)
- [X] T007 [US1] Run `npx vitest run src/catalog/catalog.test.ts src/features/catalog/YearFilter.test.tsx src/features/catalog/CatalogPage.test.tsx` and `npx playwright test tests/e2e/catalog-year-filter.spec.ts`; confirm every new test from T003–T006 fails for the expected reason (missing export/component/UI), and that all pre-existing tests in those files still pass

### Implementation for User Story 1

- [X] T008 [US1] In `src/catalog/catalog.ts` add `NO_YEAR_RANGE`, `yearOptions` and `isYearRangeActive` per `contracts/year-filter-modules.md` (initial values of `YearRange.from`, `YearRange.to`, `YearRange.includeUnknown` and the "Active" definition from `data-model.md`; options per `data-model.md` "Year options", distinct non-null `Book.year`, ascending, no mutation); `sortBooks` and `filterBooks` unchanged
- [X] T009 [US1] In `src/catalog/catalog.ts` add `normalizeYearRange(range, options)` enforcing the `data-model.md` invariant that `YearRange.from` and `YearRange.to`, when not null, are members of the options (FR-009/FR-010, research.md R-04/R-05); task-specific addition: return the identical `range` object when no end needs clearing, otherwise a new object, always keeping `YearRange.includeUnknown`
- [X] T010 [US1] In `src/catalog/catalog.ts` add `filterBooksByYear(books, range)` implementing the `data-model.md` "Filtering rule" table using `YearRange.from`, `YearRange.to`, `YearRange.includeUnknown` and `Book.year` (null = unknown) via `Array.prototype.filter` (order kept, new array, FR-011); then confirm T003 tests pass
- [X] T011 [P] [US1] Create `src/features/catalog/YearFilter.tsx`: presentational `YearFilter({ options, value, onChange })` per `contracts/year-filter-modules.md` and the structure/behaviour/accessibility sections of `contracts/year-filter-ui.md` — `<fieldset>` + `<legend>Year</legend>`, labelled native `<select>`s **From** and **To** (first option **Any** with `value=""`, then one option per year), labelled checkbox **Include books with unknown year**; enforce the `data-model.md` invariant `YearRange.from <= YearRange.to` by marking To options `< value.from` and From options `> value.to` as `disabled`; parse values per research.md R-07 (`"" → null`, else `Number`); each change calls `onChange` once with the full next `YearRange`; Tailwind only: `flex flex-wrap gap-3`, `slate-500` borders, focus ring `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700` (as `src/features/catalog/SearchField.tsx`); then confirm T004 tests pass
- [X] T012 [US1] Wire the filter into `src/features/catalog/CatalogPage.tsx` per `contracts/year-filter-modules.md` "CatalogPage": `useState<YearRange>(NO_YEAR_RANGE)` (`YearRange` per `data-model.md`); each render compute `options = yearOptions(books)`, `effectiveRange = normalizeYearRange(yearRange, options)`, call `setYearRange(effectiveRange)` during render when the reference differs (research.md R-04, no `useEffect`), pass `filterBooksByYear(filterBooks(sortBooks(books), query), effectiveRange)` to `BookList`; render `<YearFilter options={options} value={effectiveRange} onChange={setYearRange} />` directly below the search/Add book row and above the Books section only when `options.length > 0`; `BookList`, `SearchField` and `useCatalog` unchanged; then confirm T005 tests pass
- [X] T013 [US1] Run `npx playwright test tests/e2e/catalog-year-filter.spec.ts` and fix implementation (not tests, unless a test contradicts the contracts) until all AS1–AS13 e2e tests pass

**Checkpoint**: User Story 1 is fully functional and independently testable.

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Regression, gates and validation across the whole app.

- [X] T014 Re-run the existing catalog e2e specs `tests/e2e/catalog-*.spec.ts` (especially `tests/e2e/catalog-search.spec.ts` and keyboard flows that Tab from search to Add book) and the full `npm run test:unit`; confirm no existing test was changed or broke (plan.md "Existing tests that change: none expected")
- [X] T015 Run all five gates (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`) and confirm each exits 0 (SC-006); fix any lint findings in `src/catalog/catalog.ts`, `src/features/catalog/YearFilter.tsx` or `src/features/catalog/CatalogPage.tsx`
- [X] T016 Verify `git diff main -- package.json package-lock.json src/catalog/useCatalog.ts src/catalog/storage.ts src/features/catalog/BookList.tsx src/features/catalog/SearchField.tsx` is empty (no new dependency, storage, BookList or SearchField change)
- [X] T017 Walk through `specs/037-catalog-year-filter/quickstart.md` "Manual check" and "Hidden-filter check" with `npm run dev` and confirm each expected result (verified by the e2e suite against the production preview build, which covers every row; no hands-on browser session was run)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none
- **Foundational (Phase 2)**: after Setup; blocks US1 (all tests and code import `YearRange`)
- **User Story 1 (Phase 3)**: after Foundational
- **Polish (Phase 4)**: after US1

### Within User Story 1

- T003, T004, T005, T006 (tests) → T007 (seen failing) → implementation
- T008 → T009 → T010 (same file `src/catalog/catalog.ts`, sequential)
- T011 depends only on T002/T007 and can run alongside T008–T010
- T012 depends on T008–T011
- T013 depends on T012

### User Story Dependencies

- **US1 (P1)**: only story; no dependency on other stories (independent of the subject-filter story in epic #35)

## Parallel Example: User Story 1

```bash
# Write all failing tests together (four different files):
Task: "T003 Unit tests for year functions in src/catalog/catalog.test.ts"
Task: "T004 Component tests in src/features/catalog/YearFilter.test.tsx"
Task: "T005 Integration tests in src/features/catalog/CatalogPage.test.tsx"
Task: "T006 E2E spec in tests/e2e/catalog-year-filter.spec.ts"

# After T007, build the component while the pure functions are implemented:
Task: "T008–T010 Pure functions in src/catalog/catalog.ts"
Task: "T011 YearFilter component in src/features/catalog/YearFilter.tsx"
```

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: confirm green baseline
2. Phase 2: add `YearRange`
3. Phase 3: tests red → pure functions → component → page wiring → tests green
4. **STOP and VALIDATE**: quickstart.md manual check
5. Phase 4: regression and five gates, then open the single PR for story #37

### Incremental Delivery

The feature is one story, so it ships as one increment (constitution: one PR per story). Within it,
the pure logic (T008–T010) is a safe intermediate commit: it is unused by the UI until T012.

## Notes

- [P] tasks touch different files and have no dependency on incomplete tasks
- Tests must be seen failing (T007) before implementation (Principle II)
- Commit after each task or logical group
- Avoid label collisions: scope From/To lookups with `exact: true` or within the Year group (plan.md Risk 2)
