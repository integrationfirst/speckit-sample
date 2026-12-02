---

description: "Task list for Show the Cover and Extra Book Details"
---

# Tasks: Show the Cover and Extra Book Details

**Input**: Design documents from `specs/004-book-cover-details/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: REQUIRED. FR-013 requires every acceptance scenario to have an automated test that never loads real cover images or contacts Open Library, and constitution Principle II (Test-First, non-negotiable) requires tests to be written and **seen to fail** before the implementation. In the story phase, every "Tests" task comes before the "Implementation" tasks; run each new test and confirm it fails (red) before starting the implementation task that makes it pass (green).

**Organization**: One user story (US1, P1; GitHub story #17, epic #15), delivered as one pull request stacked on feature 003 (constitution, Development Workflow). Setup and foundational tasks ship in the same pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: User story the task belongs to (US1)
- Exact copy, roles, accessible names, focus targets and layout come from [contracts/details-ui.md](./contracts/details-ui.md) (the "UI contract"); signatures and test helpers from [contracts/details-modules.md](./contracts/details-modules.md) (the "module contract"); field rules, stored form and state transitions from [data-model.md](./data-model.md); decisions R-xx from [research.md](./research.md).

## Path Conventions

Single project at the repository root: logic in `src/catalog/`, UI in `src/features/catalog/`, unit and component tests colocated as `*.test.ts(x)`, end-to-end tests in `tests/e2e/`, recorded Open Library answers in `tests/fixtures/open-library/` (plan.md "Project Structure").

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Recorded answer and e2e helpers that the new tests use (research R-11). No dependency or config change (research R-12).

- [ ] T001 [P] Create `tests/fixtures/open-library/full-details.json`: object keyed `"ISBN:9780132350884"` shaped like the existing `clean-code.json` (title "Clean Code", one author "Robert C. Martin") plus every source field in data-model.md › "Open Library response": `subtitle` "A Handbook of Agile Software Craftsmanship", `publishers` `[{ "name": "Prentice Hall" }, { "name": "Pearson Education" }]`, `publish_date` "July 2008", `number_of_pages` 431, **7** `subjects` (`{ name, url }`, distinct names in a fixed order, to prove the cap of 5), `cover` `{ small, medium, large }` URLs of the form `https://covers.openlibrary.org/b/id/{id}-S|M|L.jpg` with one numeric id, and `key` "/books/OL…M" (a real-looking OLID); leave the five 003 fixtures untouched
- [ ] T002 [P] Create `tests/e2e/helpers/covers.ts` per the module contract › "Test helpers": `mockCovers(page, mode: "image" | "fail")` routes `https://covers.openlibrary.org/**`, counts calls (`{ calls(): number }`), and either fulfils with a tiny in-memory PNG (base64 constant, `contentType: "image/png"`, no binary file in the repo) or aborts; `expectNoBrokenImages(page)` asserts every `img` on the page has `complete === true` and `naturalWidth > 0`
- [ ] T003 [P] Extend `tests/e2e/helpers/catalog.ts`: `SeedBook` gains optional `openLibrary` (typed as data-model.md `Book.openLibrary`); add `seedCatalogV2(page, books)` that writes `{ version: 2, books }` to `localStorage["library-catalog"]` exactly as the existing `seedCatalog` writes version 1 (keep `seedCatalog` writing version 1, unchanged, for the upgrade tests); add `readStored(page)` returning the parsed stored envelope (or `null`)
- [ ] T004 [P] Add `"full-details"` to `FixtureName` in `tests/e2e/helpers/openLibrary.ts` (no other change)

**Checkpoint**: `npm run typecheck` and `npm run lint` pass; existing unit and e2e tests unchanged and green.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared types every new test and module imports. Type-only change, no runtime behaviour.

- [ ] T005 Update `src/catalog/types.ts` per the module contract: make `BookFields` the explicit editable core (data-model.md `BookFields`: `title`, `author`, `isbn`, `year: number | null`, `copies`) instead of `Omit<Book, "id">`; add exported `OpenLibraryDetails` with the optional fields data-model.md `OpenLibraryDetails.subtitle`, `OpenLibraryDetails.publisher`, `OpenLibraryDetails.publishDate`, `OpenLibraryDetails.pages`, `OpenLibraryDetails.subjects`, `OpenLibraryDetails.coverId`, `OpenLibraryDetails.url`; make `Book extends BookFields` with `id` and optional `openLibrary?: OpenLibraryDetails` (data-model.md `Book.openLibrary`; absent, never `undefined`, under `exactOptionalPropertyTypes`); run `npm run typecheck` and fix only type fallout (no behaviour change); all existing tests still pass

**Checkpoint**: Foundation ready; `npm run typecheck` and `npm run test:unit` pass.

---

## Phase 3: User Story 1 - Show the cover and extra details (Priority: P1) 🎯 MVP

**Goal**: Saving a looked-up book also stores its subtitle, publishers, publish date, pages, first 5 subjects, cover id and Open Library link in `openLibrary`; the list shows a 48 × 72 cover or a decorative placeholder plus a **Details** button that opens a modal details view (medium cover, every present field, "View on Open Library", credit) with keyboard open/close and focus return; a "Data from Open Library" credit appears once per view that shows Open Library data; storage moves to version 2 while version 1 still loads and is rewritten as version 2 at the first change.

**Independent Test**: With `mockOpenLibrary` answering `full-details.json` and `mockCovers(page, "image")`, look up and save `9780132350884`: the list shows `img` "Cover of Clean Code" and the credit; **Details for Clean Code** shows every field and "View on Open Library"; reload keeps all of it and storage is `version: 2`. Add a book by hand: placeholder, details show only its own fields, no Open Library links. Seed a version 1 catalog, reload: every book listed with placeholders and storage still version 1; edit one book: storage is version 2 with every book.

### Tests for User Story 1 (write first, confirm they FAIL) ⚠️

- [ ] T006 [P] [US1] Extend `src/catalog/openLibrary.test.ts` (functions do not exist yet): `describe("toOpenLibraryDetails")` — [AS1] `full-details.json`'s entry maps to `{ subtitle, publisher: "Prentice Hall, Pearson Education", publishDate: "July 2008", pages: 431, subjects: <first 5 names in order>, coverId: <the id>, url: "https://openlibrary.org/books/OL…M" }` (data-model.md `OpenLibraryDetails.*`, research R-02); edge case: 7 subjects → first 5 in order; edge case: `sparse.json` yields only `url` if its entry has a valid `key`, otherwise `undefined`; wrongly typed values (`subtitle: 5`, `number_of_pages: "431"`, `number_of_pages: 0`, `publishers: "x"`, blank names, `subjects` with non-string names) are left out, never `""`/`null`; no cover → no `coverId`; cover URL on another host, `http:`, or non-numeric id → no `coverId`; `cover.medium` preferred over `small` over `large`; `key` not matching `/books/OL\d+M` (e.g. `/works/OL1W`, `javascript:…`) → no `url`; an entry yielding nothing → `undefined`; non-object entry → `undefined`, never throws. `coverUrl(123, "S")` = `https://covers.openlibrary.org/b/id/123-S.jpg?default=false` and `"M"` likewise (research R-03); `COVERS_ORIGIN` equals `https://covers.openlibrary.org`. In `describe("lookupIsbn")`: [AS1] `full-details.json` → `found` with `openLibrary` equal to the mapping above; update the existing `found` assertions for 003 fixtures to include `openLibrary` (whatever `toOpenLibraryDetails` yields for them), and still exactly one `fetchFn` call (research R-01)
- [ ] T007 [P] [US1] Extend `src/catalog/useIsbnLookup.test.tsx`: [AS1] with `fetch` answering `full-details.json`, `onFound` is called once with `(details, openLibrary)` where `openLibrary` is the T006 mapping; with `clean-code.json`, the second argument is whatever `toOpenLibraryDetails` yields; status transitions unchanged (module contract)
- [ ] T008 [P] [US1] Extend `src/catalog/storage.test.ts`: change the existing "writes a version 1 envelope…" test to expect `version: 2`, and make the "unknown version" test use `3` (plan "Existing tests that change"); [AS4] a book with full `openLibrary` round-trips through `saveCatalog`/`loadCatalog` in a version 2 envelope; [AS9] a version 1 envelope loads as `stored` with every book intact and no `openLibrary` (an `openLibrary` property on a v1 book is dropped, data-model.md "Stored form"); [AS10] `saveCatalog` writes `{ version: 2, books }` and the stored JSON contains `coverId` only, no image data (edge case "Image storage"); a v2 book without `openLibrary` loads; `openLibrary: {}` loads as absent; unknown properties inside `openLibrary` are dropped; `isOpenLibraryDetails` enforces data-model.md `OpenLibraryDetails.url` and `OpenLibraryDetails.coverId` on load; edge case "Unreadable stored data" → `unreadable` for: version 3, `url` "https://example.com/books/OL1M", `url` "javascript:alert(1)", `coverId` 0, `coverId` 1.5, 6 subjects, a blank subject, `pages` "431", non-object `openLibrary` (each violates data-model.md `OpenLibraryDetails.*`)
- [ ] T009 [P] [US1] Extend `src/catalog/useCatalog.test.tsx`: [AS1] `addBook(fields, openLibrary)` returns and stores a book with that `openLibrary`; `addBook(fields)` stores a book with no `openLibrary` property; FR-003 `updateBook(id, fields)` on a looked-up book keeps its `openLibrary` unchanged; [AS9] loading a seeded version 1 catalog does not write to storage (stored value byte-identical after render); [AS10] the first add, the first edit and the first remove on a loaded v1 catalog each save `version: 2` with every book kept
- [ ] T010 [P] [US1] Write `src/features/catalog/BookCover.test.tsx` (`BookCover.tsx` does not exist yet), querying by role/alt only: [AS2] `size="small"` with `coverId` 123 renders `img` "Cover of Clean Code" with `src` `coverUrl(123, "S")`, `width` 48, `height` 72, `loading="lazy"`; `size="medium"` uses `coverUrl(123, "M")`, `width` 128, `height` 192; [AS5] no `coverId` → no `img` in the document and a placeholder element with `aria-hidden="true"`; [AS6] `fireEvent.error(img)` → the `img` is removed and the `aria-hidden` placeholder shown; rerendering with a different `coverId` after an error shows an `img` again (data-model.md "Cover display state")
- [ ] T011 [P] [US1] Write `src/features/catalog/BookDetailsDialog.test.tsx` (`BookDetailsDialog.tsx` does not exist yet) per the UI contract › "Details view": [AS3] for a looked-up book with every field, `dialog` named by the title, subtitle under the heading, `img` "Cover of Clean Code" with the `M` URL, `dt`/`dd` pairs in the contract order (Author, Publisher, Publish date, Year, Pages, Subjects as a `list` of 5 `listitem`s, ISBN, Copies), `link` "View on Open Library" → `openLibrary.url`, `button` "Close" focused on open; [AS8] `link` "Data from Open Library" → `https://openlibrary.org/`; [AS6] `fireEvent.error` on the medium cover shows the `aria-hidden` placeholder and no `img`; [AS7] a hand-entered book (no `openLibrary`, `year: null`) shows only Author, ISBN, Copies terms (no Year, no empty labels), no "View on Open Library" link and no credit; edge case "Missing extra fields": an `openLibrary` with only `publisher` and `url` shows only those extra rows; Close and Escape call `onClose`; the component never calls any catalog mutation
- [ ] T012 [P] [US1] Extend `src/features/catalog/BookListItem.test.tsx`: [AS2] a book with `openLibrary.coverId` shows `img` "Cover of {title}"; [AS5] a hand-entered book shows no `img` (placeholder only); buttons in order `Details for {title}`, `Edit {title}`, `Remove {title}`, with visible text "Details"; activating **Details** calls `onDetails(book.id)`; the list item does not show subtitle, publisher, pages or subjects (UI contract › "Catalog list item")
- [ ] T013 [P] [US1] Extend `src/features/catalog/BookList.test.tsx`: [AS8] exactly one `link` "Data from Open Library" → `https://openlibrary.org/`, placed after the list, when at least one **shown** book has `openLibrary.coverId`; none when no shown book has one (including when the only book with a cover is filtered out by search, and when books have `openLibrary` without `coverId`)
- [ ] T014 [P] [US1] Extend the `describe("ISBN lookup")` block in `src/features/catalog/BookFormDialog.test.tsx` (stub `fetch` with `full-details.json`): [AS1] lookup then Save calls `onSave(fields, openLibrary)` with the T006 mapping; FR-002 / edge case "ISBN changed after a lookup": lookup succeeds, then any edit to the ISBN field (even retyping the same value), then Save → `onSave` receives no second argument; a hand-typed add with no lookup → no second argument; Edit mode never passes a second argument
- [ ] T015 [P] [US1] Extend `src/features/catalog/CatalogPage.test.tsx`: [AS11] clicking **Details for {title}** opens `dialog` "{title}" with focus on **Close**; Close returns focus to that book's **Details for {title}** button; Escape closes and returns focus likewise; FR-003 after lookup-and-save (fetch stubbed with `full-details.json`), editing the book's copies keeps its cover `img` in the list and its details in the dialog; opening and closing Details does not write to storage
- [ ] T016 [P] [US1] Write `tests/e2e/catalog-details.spec.ts` using `mockOpenLibrary` (answering `fixture("full-details")`) and `mockCovers` in **every** test, plus `expectNoA11yViolations`/`expectNoHorizontalScroll` from the existing helpers: [AS1 AS2 AS3 AS8] look up and save `9780132350884` → `img` "Cover of Clean Code", credit link under the list, `expectNoBrokenImages`, `expectNoA11yViolations` (axe state 1 needs a loaded cover, a placeholder and the credit: seed one hand-entered book first) [AS13]; open **Details for Clean Code** → every field, exactly 5 subjects, "View on Open Library" href, credit; `readStored` envelope has `version: 2` and the book's `openLibrary` with numeric `coverId` and no image data; [AS4] reload → same cover and details; [AS5 AS7] book added by hand → no `img` for it, details show only Author, Year, ISBN, Copies and no Open Library links; [AS6] `mockCovers(page, "fail")` with a `seedCatalogV2` looked-up book → placeholders in list and details, `expectNoBrokenImages`; [AS9 AS10] `seedCatalog` (v1) + reload → every book listed with placeholders, `readStored` still `version: 1`; edit one book's copies → `version: 2` with every book; [AS11 AS13] keyboard only: Tab to **Details for Clean Code**, Enter → focus on Close, `expectNoA11yViolations` (axe state 2), Escape → focus back on the Details button; reopen and Enter on Close → same; [AS12] 320 × 640 viewport with a `seedCatalogV2` book having a very long subtitle, two long publishers and 5 long subjects → `expectNoHorizontalScroll` on the list and with Details open
- [ ] T017 [US1] Run `npm run test:unit` and `npx playwright test tests/e2e/catalog-details.spec.ts`; confirm every test from T006–T016 fails for the expected reason (missing export/component/button/credit, version 1 written), not a typo or an unintercepted network/cover request

### Implementation for User Story 1

- [ ] T018 [US1] Implement in `src/catalog/openLibrary.ts` per the module contract: `COVERS_ORIGIN`, `coverUrl(coverId, size)` (research R-03), and total `toOpenLibraryDetails(entry: unknown)` that narrows with type guards only (no `any`, no casts) and builds data-model.md `OpenLibraryDetails.subtitle`, `OpenLibraryDetails.publisher`, `OpenLibraryDetails.publishDate`, `OpenLibraryDetails.pages`, `OpenLibraryDetails.subjects`, `OpenLibraryDetails.coverId` and `OpenLibraryDetails.url` from the sources in research R-02, returning `undefined` when nothing is kept; `LookupOutcome` `found` gains `openLibrary` and `classify` fills it from the same record (still one request); make T006 pass
- [ ] T019 [US1] Update `src/catalog/useIsbnLookup.ts`: `start(isbn, onFound)` calls `onFound(outcome.details, outcome.openLibrary)`; transitions unchanged; update the call site in `src/features/catalog/BookFormDialog.tsx` only enough to compile (new argument ignored until T027); make T007 pass
- [ ] T020 [P] [US1] Update `src/catalog/storage.ts` (research R-06): add exported `isOpenLibraryDetails(value)` enforcing data-model.md `OpenLibraryDetails.subtitle`, `OpenLibraryDetails.publisher`, `OpenLibraryDetails.publishDate`, `OpenLibraryDetails.pages`, `OpenLibraryDetails.subjects`, `OpenLibraryDetails.coverId` and `OpenLibraryDetails.url` on load (share the URL/id patterns with `openLibrary.ts` rather than duplicating them); `loadCatalog` accepts `version: 1` (core `isBook` rules, `openLibrary` never read) and `version: 2` (core rules plus `isOpenLibraryDetails` for data-model.md `Book.openLibrary`; unknown properties dropped; `{}` read as absent); any other version or bad value → `unreadable` (unchanged rule); `saveCatalog` always writes `version: 2`; `loadCatalog` never writes; make T008 pass
- [ ] T021 [P] [US1] Update `src/catalog/useCatalog.ts` per the module contract: `addBook(fields, openLibrary?)` stores data-model.md `Book.openLibrary` only when given (no `openLibrary: undefined` key); `updateBook(id, fields)` writes `{ ...existing, ...fields }` so `openLibrary` is kept (FR-003); load path never commits; make T009 pass
- [ ] T022 [P] [US1] Create `src/features/catalog/BookCover.tsx` (research R-07, UI contract): `BookCover({ coverId, title, size })` renders `<img alt="Cover of {title}" src={coverUrl(coverId, size === "small" ? "S" : "M")}>` with `width`/`height` 48 × 72 or 128 × 192, `loading="lazy"` for small, `decoding="async"`, fixed Tailwind box, `object-contain` and neutral background; on `error` switch to a same-size `<div aria-hidden="true">` placeholder with a neutral fill and a simple inline SVG book outline; `failed` state resets when `coverId` changes (key on `coverId`); no `img` rendered when `coverId` is absent or failed; make T010 pass
- [ ] T023 [P] [US1] Create `src/features/catalog/OpenLibraryCredit.tsx` (research R-09): `<p className="text-sm …"><a href="https://openlibrary.org/" className="text-blue-700 underline focus-visible:outline-blue-700 …">Data from Open Library</a></p>`, same-tab link, existing focus style
- [ ] T024 [US1] Create `src/features/catalog/BookDetailsDialog.tsx` on the existing `Modal` (research R-08, UI contract › "Details view"): title = `book.title`, subtitle `<p>` under it, `BookCover size="medium"`, `<dl>` rows in the contract order only for present values (data-model.md `OpenLibraryDetails.*`, `Book` core fields; `year` omitted when `null`), subjects as `<ul>`, "View on Open Library" link only when `openLibrary.url` present, `OpenLibraryCredit` only when `openLibrary` present, `button type="button"` "Close" as initial focus; Escape → `onClose`; cover above the list below `sm`, side by side from `sm`, `break-words` on values (research R-10); depends on T022, T023; make T011 pass
- [ ] T025 [US1] Update `src/features/catalog/BookListItem.tsx` (research R-10): `flex gap-3` layout with `BookCover size="small"` (`shrink-0`, `coverId` from `book.openLibrary?.coverId`) and the existing content in a `min-w-0 flex-1` column with `break-words`; add the **Details** button first (visible "Details", accessible name `Details for {title}`, existing `buttonStyles`), `BookItemActions` gains `onDetails(bookId)`, `BookButtonKind` gains `"details"` and its ref is registered like Edit/Remove; depends on T022; make T012 pass
- [ ] T026 [US1] Update `src/features/catalog/BookList.tsx`: render one `OpenLibraryCredit` after the `<ul>` when any shown book has `openLibrary?.coverId`; pass `onDetails` through; depends on T023, T025; make T013 pass
- [ ] T027 [US1] Update `src/features/catalog/BookFormDialog.tsx` (research R-05, data-model.md "Add-form lookup state"): add-mode local state `lookedUp` set from `onFound`'s second argument, cleared in the existing `change("isbn")` branch (FR-002); `onSave(fields, lookedUp)` on a valid Save in add mode (omit the argument when `undefined`); edit mode calls `onSave(fields)` only; make T014 pass
- [ ] T028 [US1] Update `src/features/catalog/CatalogPage.tsx` (research R-08, data-model.md "View state"): `DialogState` gains `{ kind: "details", bookId }`; `onDetails` opens it; render `BookDetailsDialog` for that book; on close set `pendingFocus` to that book's `details` button via the existing focus-return mechanism; `handleAdd(fields, openLibrary)` calls `addBook(fields, openLibrary)`; depends on T021, T024, T026, T027; make T015 pass
- [ ] T029 [US1] Run `npm run test:unit` and `npm run test:e2e`; make every T006–T016 test pass (green) and confirm all pre-existing unit tests and e2e specs (`catalog-*.spec.ts`, `home.spec.ts`) still pass, changed only as listed in plan.md "Existing tests that change" (SC-006); refactor while green

**Checkpoint**: User Story 1 is fully functional and independently testable; all 13 acceptance scenarios and the 10 edge cases are covered by the tests in the traceability table below.

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Gate and traceability. The live check against the real Open Library and Covers services (quickstart §3–4) is a note for the PR reviewer, not a task, because the automated implement step cannot reach the network.

- [ ] T030 Run the full quality gate from quickstart §1 (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`); every command exits 0, and `package.json` and `package-lock.json` are unchanged (research R-12)
- [ ] T031 [P] Replace the "Unit / component" and "E2E" cells of the traceability table in `specs/004-book-cover-details/plan.md` with the final test names from T006–T016, so every scenario AS1–AS13 points to at least one named test (FR-013, constitution Principle II)

---

## Traceability (acceptance scenario → test task)

| Scenario | Unit / component | E2E (T016) |
|----------|------------------|------------|
| AS1 | T006, T007, T009, T014 | ✓ (stored envelope) |
| AS2 | T010, T012 | ✓ + `expectNoBrokenImages` |
| AS3 | T011 | ✓ |
| AS4 | T008 | ✓ (reload) |
| AS5 | T010, T012 | ✓ |
| AS6 | T010, T011 | ✓ (`mockCovers "fail"`) |
| AS7 | T011 | ✓ |
| AS8 | T011, T013 | ✓ (list and dialog) |
| AS9 | T008, T009 | ✓ (still v1 after load) |
| AS10 | T008, T009 | ✓ (v2 after edit) |
| AS11 | T015 | ✓ (keyboard only) |
| AS12 | — | ✓ (320 px, list and dialog) |
| AS13 | — | ✓ (axe states 1 and 2) |
| Edge cases | T006 (missing fields, > 5 subjects, no cover, bad host/key), T008 (unreadable data, image storage), T009 (v1 left unchanged, editing keeps extras), T011 (missing fields, cover fails only in details), T014 (ISBN changed after lookup), T015 (editing keeps cover) | ✓ (long values at 320 px) |

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; T001–T004 are independent.
- **Foundational (Phase 2)**: T005 after Setup (independent of it in practice, but keeps the checkpoint simple). Blocks every story task.
- **User Story 1 (Phase 3)**: Depends on T001–T005.
- **Polish (Phase 4)**: Depends on T029.

### Within User Story 1

- Tests T006–T016 before T017 (confirm red) before any implementation task.
- T018 (`openLibrary.ts`) → T019 (`useIsbnLookup.ts`) → T027 (`BookFormDialog.tsx`).
- T018 → T022 (`BookCover` imports `coverUrl`).
- T020 (`storage.ts`) and T021 (`useCatalog.ts`) only need T005; T020 reuses the patterns exported by T018 if done after it.
- T022 + T023 → T024 (`BookDetailsDialog`); T022 → T025 (`BookListItem`) → T026 (`BookList`, also needs T023).
- T028 (`CatalogPage`) needs T021, T024, T026, T027.
- T029 after T028.

### Story completion order

Single story: Setup → Foundational → US1 → Polish. No inter-story dependencies; builds on merged features 002 and 003.

### Parallel Opportunities

- Setup: T001, T002, T003, T004 in parallel (different files).
- Tests: T006–T016 in parallel (each edits a different file).
- Implementation: T020, T021 and T023 in parallel with the T018 → T019 chain; T022 after T018 in parallel with T019–T021.
- Polish: T031 (edits `plan.md`) while T030's gate commands run.

---

## Parallel Example: User Story 1

```bash
# Write all failing tests together (different files):
Task: "T006 openLibrary.test.ts — toOpenLibraryDetails, coverUrl, found.openLibrary"
Task: "T007 useIsbnLookup.test.tsx — onFound receives openLibrary"
Task: "T008 storage.test.ts — v1 read, v2 read/write, isOpenLibraryDetails rejects"
Task: "T009 useCatalog.test.tsx — addBook extras, updateBook keeps them, v1 → v2 on first change"
Task: "T010 BookCover.test.tsx — img vs aria-hidden placeholder, error fallback"
Task: "T011 BookDetailsDialog.test.tsx — fields, links, credit, hand-entered book"
Task: "T012 BookListItem.test.tsx — cover and Details button"
Task: "T013 BookList.test.tsx — credit once when a shown book has a cover"
Task: "T014 BookFormDialog.test.tsx — extras passed on Save, dropped after ISBN edit"
Task: "T015 CatalogPage.test.tsx — Details focus in/out, edit keeps cover"
Task: "T016 tests/e2e/catalog-details.spec.ts — AS1–AS13"

# Then, during implementation:
Task: "T018 → T019 → T027 (openLibrary → useIsbnLookup → BookFormDialog)"
Task: "T020 storage.ts"  # parallel
Task: "T021 useCatalog.ts"  # parallel
Task: "T023 OpenLibraryCredit.tsx"  # parallel
```

---

## Implementation Strategy

### MVP (User Story 1 only)

1. Phase 1 Setup (T001–T004): fixture and e2e helpers.
2. Phase 2 Foundational (T005): types.
3. Phase 3 tests (T006–T017): write and see red.
4. Phase 3 implementation (T018–T029): parser → hook → storage → catalog hook → components → form → page; see green.
5. **Stop and validate**: run the Independent Test above and the full gate (T030).
6. Phase 4 (T031) and open the single pull request for story #17; the PR reviewer runs the live and upgrade checks in quickstart §3–4 before merging.

### Incremental Delivery

The feature has one story, so the MVP is the whole feature. Inside it, each implementation task turns one test file green (T018 → T006, T019 → T007, T020 → T008, T021 → T009, T022 → T010, T024 → T011, T025 → T012, T026 → T013, T027 → T014, T028 → T015, T029 → T016), which gives natural commit points.

---

## Notes

- [P] tasks = different files, no dependency on an unfinished task.
- Never load real covers or call Open Library from automated tests: Vitest relies on the existing `fetch` guard and jsdom not loading images; Playwright relies on `mockOpenLibrary` and `mockCovers` in every test of the new spec.
- Only `https://openlibrary.org/books/OL…M` and a positive integer cover id may reach `href`/`src`, both when parsing and when loading storage (plan "Security note").
- Commit after each green step; do not weaken an existing test to make a new one pass (only the two `storage.test.ts` changes and the 003 `found` assertions listed in plan.md change).
