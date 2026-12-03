---

description: "Task list for Refresh an Existing Book from Open Library"
---

# Tasks: Refresh an Existing Book from Open Library

**Input**: Design documents from `specs/019-refresh-book-details/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/refresh-modules.md, contracts/refresh-ui.md, quickstart.md

**Tests**: REQUIRED. FR-013 asks for at least one automated test per acceptance scenario, and constitution Principle II (Test-First) asks for each test to be written and seen failing before its code. Test names follow the plan's traceability table.

**Organization**: One user story (US1, P1). Each test task comes before the code task it drives.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: The user story the task belongs to (US1)
- Paths are relative to the repository root (single project: `src/`, `tests/`)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm a green baseline before anything changes. No new dependency, script, fixture or storage format (research.md R-06, R-07, R-09).

- [X] T001 Run the five quality-gate scripts from quickstart.md §2 (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`) and record that all pass before any change, so later failures can be traced to this feature (package.json scripts unchanged)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: None. The lookup hook and components (`useIsbnLookup`, `IsbnLookupButton`, `IsbnLookupStatus`), the extras parser and storage (`toOpenLibraryDetails`, `isOpenLibraryDetails`, version 2 envelope), validation and the e2e helpers already exist from features 002–005. All changes belong to US1.

**Checkpoint**: Baseline green; US1 can start.

---

## Phase 3: User Story 1 - Refresh an existing book from Open Library (Priority: P1) 🎯 MVP

**Goal**: The edit form gets the add form's **Look up on Open Library** button. A successful lookup replaces Title, Author and Year and keeps the feature 004 extras in form state. **Save** stores them (keep, replace or remove), **Cancel** stores nothing, and ISBN and Copies are never changed.

**Independent Test**: With Open Library and covers mocked, open the edit form of the sample book "Clean Code" (ISBN `9780132350884`), look it up and **Save**. Its cover shows in the list, the details view shows the extras, both stay after a reload, and ISBN and copies are unchanged. Repeat with **Cancel**, not-found and network-failure answers: the add-form messages appear and the book is unchanged.

### Tests for User Story 1 (write first, confirm they FAIL) ⚠️

- [X] T002 [P] [US1] Add failing hook tests in src/catalog/useCatalog.test.tsx for the new third argument of `updateBook` (contracts/refresh-modules.md; data-model.md "Extras update", `Book.openLibrary`): `AS3 updateBook(id, fields, extras) replaces and stores the extras`, `edge case updateBook with extras replaces old extras as a whole` (old fields missing from the new object are gone), `edge case updateBook with null removes openLibrary` (property absent from the stored version 2 envelope, never `undefined` or `{}`). Keep the existing `FR-003 updateBook keeps a looked-up book's openLibrary unchanged` test as-is.
- [X] T003 [P] [US1] Add a failing `describe("Refresh")` block in src/features/catalog/BookFormDialog.test.tsx, rendering the dialog in edit mode with an injected `fetch` that answers from `tests/fixtures/open-library/` (`full-details.json`, `clean-code.json`, `sparse.json`, `not-found.json`) and a network error. Cover: `AS1 the edit form shows Look up on Open Library after the ISBN field and no Search Open Library`; `AS2 a lookup fills Title, Author and Year and announces "Details filled in from Open Library" without calling onSave`; `AS4 Save passes the ISBN exactly as typed and the original copies` (data-model.md `Book.isbn`, `Book.copies`); `AS6 not found shows the message and keeps every field; Save keeps extras` (`onSave` called with no extras argument); `AS7 a network error shows the message and Try again and keeps every field`; `AS8 an invalid ISBN shows "ISBN is not valid" and sends no request`; `AS9 Save after a lookup is not blocked by the book's own ISBN`; `AS9 another book's ISBN is blocked after a lookup`; `AS10 the lookup button keeps focus while loading` (`aria-disabled`, never `disabled`).
- [X] T004 [US1] In the same `Refresh` block of src/features/catalog/BookFormDialog.test.tsx (after T003, same file), add failing edge-case tests for the save argument (data-model.md "Edit-form lookup state" `lookedUp` and "Extras update"): `edge case Save without a lookup passes no extras` (argument omitted/`undefined`); a successful `full-details.json` lookup passes the extras object (`Book.openLibrary` replaced); `edge case a record with no extras saves null` (`sparse.json`, also leaves Year empty when the record has none, `Book.year`); `edge case a failed second lookup keeps the first lookup's values and extras`; `edge case editing the ISBN after a lookup saves no extras` (filled title/author/year stay); `edge case editing the ISBN while loading applies nothing`; `edge case a second press while loading sends no second request`; `edge case a record with no authors leaves Author empty and blocks Save` (`sparse.json`, `Book.author` required rule).
- [X] T005 [P] [US1] Add failing page tests in src/features/catalog/CatalogPage.test.tsx under `describe("story #19")`, with injected `fetch` answers and the sample catalog: `AS3 refreshing a sample book shows its cover and details` (Edit "Clean Code" → Look up → Save → list shows the small cover, Details shows subtitle, publisher, publish date, pages, subjects, "View on Open Library" and the "Data from Open Library" credit; stored catalog has the new `openLibrary`); `AS5 Cancel after a lookup leaves the stored book unchanged` (stored book deep-equals the pre-edit book, including any existing `openLibrary`); `edge case closing during a lookup changes nothing` (close while loading, then resolve the answer; no field or stored change).
- [X] T006 [P] [US1] Create failing Playwright spec tests/e2e/catalog-refresh.spec.ts, mocking both hosts with `mockOpenLibrary` + `fulfillJson(fixture(...))` from tests/e2e/helpers/openLibrary.ts and `mockCovers(page, "image")` / `expectNoBrokenImages` from tests/e2e/helpers/covers.ts, seeding with tests/e2e/helpers/catalog.ts. Tests: `AS1 AS2 AS3 AS4 refreshes Clean Code, saves, and shows cover and details after a reload` (stored catalog unchanged before Save; ISBN `978-0-13-235088-4` and copies unchanged after Save and reload); `AS5 Cancel after a lookup leaves the book unchanged after a reload`; `AS6 not found shows its message and the book is unchanged`; `AS7 AS11 a network error shows Try again, passes axe, and the book is unchanged`; `AS7 no answer after 10 seconds shows the error` (`page.clock`, `LOOKUP_TIMEOUT_MS`); `AS10 AS11 the refresh flow works with the keyboard alone` (Tab/Enter/Escape only, focus stays in the dialog, status announced via `role="status"`, axe scan with "Details filled in from Open Library" showing, focus returns to the book's Edit button after Save); `edge case no horizontal scroll at 320 px with a lookup result showing` (also with the error showing). Confirm no request reaches the real `openlibrary.org` or `covers.openlibrary.org`.

### Implementation for User Story 1

- [X] T007 [US1] Extend `updateBook` in src/catalog/useCatalog.ts to `updateBook(id: string, fields: BookFields, openLibrary?: OpenLibraryDetails | null): void` per contracts/refresh-modules.md and data-model.md "Extras update" (`Book.openLibrary`): omitted/`undefined` keeps the stored extras; an object replaces them as a whole; `null` removes the property by destructuring it out (never assign `undefined`, `exactOptionalPropertyTypes`). Unknown id → no change and no write. Make T002 pass (depends on T002).
- [X] T008 [US1] In src/features/catalog/BookFormDialog.tsx, show the lookup in edit mode (research.md R-01; contracts/refresh-ui.md "Edit dialog structure"): change the `withLookup` condition from `isAdd && name === "isbn"` to `name === "isbn"` so `IsbnLookupButton` and `IsbnLookupStatus` render for both modes after the ISBN input, reusing `runLookup`, `applyLookup`, `useIsbnLookup`, the ISBN-change `cancel()` and the Try-again focus handling unchanged; keep `OpenLibrarySearch` add-only; keep the dialog name "Edit {original title}" during a lookup. A found answer replaces title, author and year (data-model.md `Book.title`, `Book.author`, `Book.year`) and never touches ISBN or copies (data-model.md `Book.isbn`, `Book.copies`). Make the T003 tests pass (depends on T003).
- [X] T009 [US1] In src/features/catalog/BookFormDialog.tsx (after T008, same file), change the internal lookup state to `lookedUp: { openLibrary: OpenLibraryDetails | undefined } | null` (data-model.md "Edit-form lookup state" `lookedUp`): set it only on a `found` answer, clear it to `null` when the ISBN is edited or a search result is picked (add mode), and leave it untouched on not-found, unreachable, timeout, invalid ISBN or cancel. Widen `onSave` to `(fields: BookFields, openLibrary?: OpenLibraryDetails | null) => void` (contracts/refresh-modules.md) and compute the argument per data-model.md "Extras update" (`Book.openLibrary`): add mode passes `lookedUp?.openLibrary` (never `null`); edit mode passes nothing when `lookedUp === null`, the object when `lookedUp.openLibrary` is set, and `null` when it is `undefined`. Make the T004 tests pass (depends on T004, T007 for the shared type).
- [X] T010 [US1] In src/features/catalog/CatalogPage.tsx, forward the extras in the edit handler: `onSave={(fields, openLibrary) => { updateBook(editingBook.id, fields, openLibrary); closeDialog({ kind: "edit", bookId: editingBook.id }); }}` (contracts/refresh-modules.md). Leave the add handler's behaviour unchanged; it accepts the widened type and treats `null` as "no extras". Make the T005 tests pass (depends on T005, T007, T009).
- [X] T011 [US1] Run `npx playwright test tests/e2e/catalog-refresh.spec.ts` and make every T006 test pass. Fix only wiring in src/features/catalog/BookFormDialog.tsx or src/features/catalog/CatalogPage.tsx; add no new markup or styles unless axe or the 320 px check fails, and then only Tailwind utilities (depends on T006, T008–T010).

**Checkpoint**: US1 is fully functional: all 11 acceptance scenarios and 8 edge cases have passing tests (plan.md traceability table).

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Prove nothing else changed (SC-006) and record the final test names.

- [X] T012 [P] Run the existing add-form and related suites unchanged and confirm they pass: src/features/catalog/BookFormDialog.test.tsx (including `AS1 the edit form has no Search Open Library`), src/features/catalog/IsbnLookup.test.tsx, src/features/catalog/OpenLibrarySearch.test.tsx, tests/e2e/catalog-lookup.spec.ts, tests/e2e/catalog-details.spec.ts, tests/e2e/catalog-edit.spec.ts, tests/e2e/catalog-open-library-search.spec.ts
- [X] T013 [P] Update the "Acceptance-scenario traceability (FR-013)" table in specs/019-refresh-book-details/plan.md with the final test names from T002–T006 if any changed during implementation
- [X] T014 Run the full gate from specs/019-refresh-book-details/quickstart.md §2 (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`) and confirm all five pass; optionally walk through the manual checks in quickstart.md §3

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: Empty; nothing blocks US1 beyond the baseline check.
- **User Story 1 (Phase 3)**: Depends on T001.
- **Polish (Phase 4)**: Depends on US1 being complete.

### User Story Dependencies

- **User Story 1 (P1)**: The only story. It relies on features 002 (edit form, duplicate-ISBN rule), 003 (lookup) and 004 (extras, storage), which are already merged.

### Within User Story 1

```text
T002 ─────────────► T007 ─┐
T003 ─► T004 ─► T008 ─► T009 ─┤
T005 ─────────────────────────┴─► T010 ─┐
T006 ───────────────────────────────────┴─► T011
```

- Tests (T002–T006) are written first and seen failing.
- T007 (hook) before T009 and T010 (callers of the widened signature).
- T008 before T009 (same file).
- T010 before T011 (e2e needs the full wiring).

### Parallel Opportunities

- T002, T003, T005 and T006 touch different files and can be written in parallel. T004 follows T003 (same file).
- T007 (src/catalog/useCatalog.ts) and T008 (src/features/catalog/BookFormDialog.tsx) can be implemented in parallel once their tests exist.
- T012 and T013 can run in parallel.

---

## Parallel Example: User Story 1

```bash
# Write the failing tests together:
Task: "Hook tests for updateBook's extras argument in src/catalog/useCatalog.test.tsx"
Task: "Refresh AS tests in src/features/catalog/BookFormDialog.test.tsx"
Task: "story #19 page tests in src/features/catalog/CatalogPage.test.tsx"
Task: "E2E spec tests/e2e/catalog-refresh.spec.ts"

# Then implement the two independent modules together:
Task: "Extend updateBook in src/catalog/useCatalog.ts"
Task: "Show the lookup in edit mode in src/features/catalog/BookFormDialog.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: confirm the baseline gate is green.
2. Phase 3: write T002–T006 and see them fail; implement T007–T011 until they pass.
3. **STOP and VALIDATE**: run the Independent Test above and quickstart.md §2.
4. Phase 4: regression check, traceability update, full gate.

### Incremental Delivery

The feature is a single story and ships as one PR (constitution Workflow). Inside it, the smallest useful steps are: hook argument (T007) → edit-mode button (T008) → save argument (T009) → page wiring (T010) → e2e green (T011). Each step leaves the existing suites green.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks.
- Tests must not contact the real Open Library or load real covers (FR-013); use the existing fixtures and helpers only.
- No new component, hook, fixture, dependency or storage format.
- Commit after each task or logical group.
