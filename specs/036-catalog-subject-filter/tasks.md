---

description: "Task list for Filter the Catalog by Subject (story #36)"
---

# Tasks: Filter the Catalog by Subject

**Input**: Design documents from `/specs/036-catalog-subject-filter/`

**Prerequisites**: plan.md, spec.md, research.md (R-01…R-10), data-model.md, contracts/subject-filter-modules.md, contracts/subject-filter-ui.md, quickstart.md

**Tests**: REQUIRED. Constitution Principle II (Test-First) and FR-012 / SC-006 ask for every acceptance scenario to map to at least one automated test. Write each test task first, run it, and **see it fail** before the matching implementation task. Test names follow the traceability table in plan.md; record the final names after implementation. No test may contact the real Open Library (use `tests/fixtures/open-library/` and the existing e2e helpers).

**Organization**: One user story (US1, P1 🎯 MVP). No new setup or blocking infrastructure is needed: no dependency, script, storage or fixture changes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: US1 = "Filter the catalog by subject"

## Path Conventions

Single-project SPA at the repository root: `src/`, `tests/e2e/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm a green baseline before changing anything.

- [X] T001 Run the five quality-gate scripts (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`) from the repository root and confirm they pass on the unchanged branch; note any pre-existing failure before starting (see specs/036-catalog-subject-filter/quickstart.md)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: None required. The feature reads `book.openLibrary?.subjects` already defined in `src/catalog/types.ts` and validated by `src/catalog/storage.ts`; the storage envelope (version 2), fixtures and e2e helpers (`seedCatalogV2`, `mockOpenLibrary`, `expectNoA11yViolations`, `expectNoHorizontalScroll` in `tests/e2e/helpers/`) are reused unchanged.

**Checkpoint**: Baseline green → US1 can start.

---

## Phase 3: User Story 1 - Filter the catalog by subject (Priority: P1) 🎯 MVP

**Goal**: A **Subject** filter (native `<details>` with a checkbox group and **Clear subjects**) sits in the catalog toolbar between the search field and **Add book**. Options are derived from the books' stored subjects, grouped case/space-insensitively, labelled with the most-used spelling, counted once per book, sorted A–Z. Selecting subjects narrows the list (any-of) in combination with the search text; the selection is pruned whenever the catalog changes; with no subjects the filter is hidden and a hint is shown.

**Independent Test**: Load a catalog with looked-up books with known subjects, select subjects alone and with search text, and check visible books, option labels and counts; load a sample-only catalog and check the filter is hidden and the hint shown (spec.md, US1).

### Tests for User Story 1 (write first, see them fail) ⚠️

- [X] T002 [P] [US1] Add failing unit tests for `subjectKey` and `subjectOptions` in src/catalog/catalog.test.ts covering the `data-model.md` SubjectKey rules and `SubjectOption.key`, `SubjectOption.label`, `SubjectOption.count` and option ordering: `subjectKey` trims and lower-cases and returns `""` for blank input; `subjectOptions › AS1 lists distinct subjects A–Z with book counts`; `› AS4 merges case and surrounding-space variants` ("Software engineering" + "software engineering " → one option, count 2); `› AS5 labels with the most-used spelling`; `› AS5 breaks a tie with the spelling first A–Z` (include the "History" vs "history" code-unit tie-break, research R-04); `› counts a book once per subject key`; `› ignores empty and whitespace-only subjects` (books built in memory); `› returns [] for books without subjects` (sample books and empty catalog); labels are trimmed
- [X] T003 [US1] Add failing unit tests for `filterBySubjects` and `keepAvailable` in src/catalog/catalog.test.ts per contracts/subject-filter-modules.md and `data-model.md` SubjectSelection / Visible list: `filterBySubjects › AS2 keeps books with any selected subject in input order`; `› excludes books without subjects when a subject is selected`; `› empty selection keeps every book` (returns a copy); matching uses `subjectKey` (case/space-insensitive); `keepAvailable › AS7 drops keys without an option`; `› returns the same array when nothing is dropped` (identity check); `AS9 search and subjects must both match` composing `filterBySubjects(filterBooks(sortBooks(books), query), selected)` with title-then-author order preserved
- [X] T004 [P] [US1] Create failing component tests in src/features/catalog/SubjectFilter.test.tsx (React Testing Library, by role/label/text) per contracts/subject-filter-ui.md: `AS1 renders one checkbox per option labelled "label (count)"` in the given order; summary named "Subject" starts closed and opens on click/Enter; checking/unchecking calls `onChange` with the key added/removed (`data-model.md` SubjectSelection transitions, kept in option order); summary shows "· N selected" only when ≥ 1 selected; **Clear subjects** button rendered only when ≥ 1 selected; `AS3 Clear subjects empties the selection` (`onChange([])`); `AS10 Clear subjects moves focus to the summary`; fieldset has the accessible name "Filter by subject"
- [X] T005 [P] [US1] Add failing tests to src/features/catalog/BookList.test.tsx for the no-results wording (research R-08): with subjects selected the status reads "No books match “{query}” in the selected subjects."; without, it stays "No books match “{query}”." (existing tests unchanged)
- [X] T006 [US1] Add failing page tests to src/features/catalog/CatalogPage.test.tsx in a `story #36` describe block, seeding subject-bearing books via the existing storage/seed approach and injecting `fetch` with `tests/fixtures/open-library/full-details.json` / `clean-code.json` where a lookup or refresh is needed: `AS3 clearing shows every book`; `AS6 adding a looked-up book adds its subjects` (option appears without reload); `AS7 deleting the only book with a selected subject removes it from the selection`; `AS7 refreshing a book so it loses a selected subject prunes the selection` (also cover an edit that removes the subject if the edit form exposes subjects; otherwise note it is covered by the refresh path); `AS8 sample books show the hint and no Subject filter` (hint text "Subjects come from looking a book up on Open Library."); `AS9 search text and a subject combine`; `edge case removing the last book with subjects hides the filter and shows the hint`; `edge case no match shows "No books match “…” in the selected subjects."`; assert stored catalog in `localStorage` is unchanged by filtering (FR-009)
- [X] T007 [P] [US1] Create failing Playwright spec tests/e2e/catalog-subject-filter.spec.ts using `seedCatalogV2`, `mockOpenLibrary`, `expectNoA11yViolations` and `expectNoHorizontalScroll` from tests/e2e/helpers/: `AS1 AS2 AS3 selecting and clearing subjects filters the list`; `AS4 AS5 variant spellings show as one option`; `AS6 adding a looked-up book shows its subjects without a reload` (seed ISBNs must differ from the fixture's `9780132350884`, plan Risk 4); `AS7 deleting the last book with a selected subject removes the option`; `AS8 sample-only catalog shows the hint and passes axe`; `AS9 search text and a subject combine`; `AS10 the filter works with the keyboard alone` (Tab to summary, Enter, Space on checkboxes, Tab to Clear subjects, Enter → focus on summary) plus axe with the panel open and two options checked; `AS11 no horizontal scroll at 320 px with the filter open` (seed long subject names and ≥ 15 options)

### Implementation for User Story 1

- [X] T008 [US1] Implement `subjectKey` and `subjectOptions` (with the exported `SubjectOption` interface) in src/catalog/catalog.ts per contracts/subject-filter-modules.md, satisfying `data-model.md` SubjectKey and `SubjectOption.key`, `SubjectOption.label`, `SubjectOption.count` and the option ordering rule; reuse the existing `Intl.Collator("en", { sensitivity: "base" })` used by `sortBooks` (research R-03, R-04); make T002 pass
- [X] T009 [US1] Implement `filterBySubjects` and `keepAvailable` in src/catalog/catalog.ts per contracts/subject-filter-modules.md and `data-model.md` SubjectSelection (`keepAvailable` returns the same array when nothing is dropped); leave `sortBooks` / `filterBooks` unchanged; make T003 pass (depends on T008)
- [X] T010 [P] [US1] Create presentational component src/features/catalog/SubjectFilter.tsx with props `{ options: readonly SubjectOption[]; selected: readonly string[]; onChange: (selected: readonly string[]) => void }` per contracts/subject-filter-ui.md and research R-01, R-02, R-09: `<details>`/`<summary>` "Subject" + " · N selected"; panel in flow below `sm`, `sm:absolute sm:right-0 sm:z-10` with width capped to the viewport from `sm`; `<fieldset>` with `sr-only` legend "Filter by subject"; option list `max-h-64 overflow-y-auto`, labels `break-words`, text `` `${label} (${count})` ``; **Clear subjects** button only when ≥ 1 selected, which calls `onChange([])` and focuses the summary via a ref; project `focus-visible:outline-2 … outline-blue-700` classes; Tailwind utilities only; make T004 pass (depends on T008 for the `SubjectOption` type)
- [X] T011 [P] [US1] Add an optional `subjectsSelected?: boolean` prop to src/features/catalog/BookList.tsx that switches the no-results status to "No books match “{query}” in the selected subjects." (research R-08); keep existing wording otherwise; make T005 pass
- [X] T012 [US1] Wire the filter into src/features/catalog/CatalogPage.tsx per research R-06, R-07, R-08 and `data-model.md` SubjectSelection / Visible list: local state `selectedSubjects: readonly string[]` (initially `[]`); derive `options = subjectOptions(books)` each render; prune with `keepAvailable` using the "adjust state while rendering" pattern (keep the previous `books` snapshot in state and update both when it differs); compute `visible = filterBySubjects(filterBooks(sortBooks(books), query), selected)`; render `SubjectFilter` between the search field and **Add book** when `options.length > 0`, otherwise the hint `<p className="text-sm text-slate-600">Subjects come from looking a book up on Open Library.</p>` under the search field; pass `subjectsSelected` to `BookList`; toolbar stays `flex-col` / `sm:flex-row sm:items-end`; make T006 pass (depends on T009, T010, T011)
- [X] T013 [US1] If `npm run lint` rejects the render-time pruning in src/features/catalog/CatalogPage.tsx, apply the research R-06 fallback: make the mutators in src/catalog/useCatalog.ts return the next `books` (update src/catalog/useCatalog.test.tsx accordingly) and prune with `keepAvailable` in the page's add/edit/refresh/remove handlers; otherwise mark this task N/A. T006 must still pass unchanged (depends on T012) — **N/A: `npm run lint` accepted the render-time pruning; no fallback applied.**
- [X] T014 [US1] Run `npx playwright test tests/e2e/catalog-subject-filter.spec.ts` and fix src/features/catalog/SubjectFilter.tsx / src/features/catalog/CatalogPage.tsx until every T007 test passes (keyboard flow, both axe states, 320 px) (depends on T012, T013)

**Checkpoint**: US1 fully functional and independently testable; all eleven acceptance scenarios and the edge cases have passing tests.

---

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T015 [P] Check existing e2e specs that seed subject-bearing books and tab from the search field to **Add book** (e.g. tests/e2e/catalog-lookup.spec.ts, tests/e2e/catalog-refresh.spec.ts, tests/e2e/catalog-add.spec.ts) still pass with the new tabbable summary; adjust only if the extra tab stop breaks them (plan "Existing tests that change")
- [X] T016 [P] Update the acceptance-scenario traceability table in specs/036-catalog-subject-filter/plan.md with the final test names
- [X] T017 Run the full quality gate (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`) and confirm all five exit 0 (FR-013, SC-006); then follow the manual walkthrough in specs/036-catalog-subject-filter/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: empty; nothing blocks US1 beyond T001.
- **US1 (Phase 3)**: after T001.
- **Polish (Phase 4)**: after T014.

### Within User Story 1

- Tests T002–T007 before their implementation: T002 → T008; T003 → T009; T004 → T010; T005 → T011; T006 → T012; T007 → T014.
- T008 → T009 (same file) and T008 → T010 (`SubjectOption` type).
- T009, T010, T011 → T012 → T013 → T014.

### Story order

Single story; no inter-story dependencies.

## Parallel Example: User Story 1

```text
# Test-writing (after T001), in parallel:
T002 + T003 are in the same file (src/catalog/catalog.test.ts) — write them together or one after the other;
in parallel with them:
Task T004: src/features/catalog/SubjectFilter.test.tsx
Task T005: src/features/catalog/BookList.test.tsx
Task T007: tests/e2e/catalog-subject-filter.spec.ts

# Implementation, after T008:
Task T010: src/features/catalog/SubjectFilter.tsx
Task T011: src/features/catalog/BookList.tsx
(while T009 completes src/catalog/catalog.ts)
```

Note: T003 is not marked [P] because it edits the same file as T002 (`src/catalog/catalog.test.ts`); run it after T002.

## Implementation Strategy

### MVP (the whole feature)

1. T001 baseline.
2. Pure logic test-first: T002/T003 → T008/T009 (unit tests green).
3. Component and list wording: T004/T005 → T010/T011.
4. Page wiring: T006 → T012 (→ T013 if lint requires).
5. E2E: T007 → T014.
6. **STOP and VALIDATE**: quickstart manual walkthrough; then Polish T015–T017 and open one PR for story #36.

### Notes

- Each test must be seen failing before its implementation task.
- Commit after each green step (logic, component, page, e2e).
- No new dependencies, scripts, fixtures or storage changes.
