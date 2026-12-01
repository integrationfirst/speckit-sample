---

description: "Task list for Library Management — Book Catalog"
---

# Tasks: Library Management — Book Catalog

**Input**: Design documents from `specs/002-library-book-catalog/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: REQUIRED. FR-022 requires every acceptance scenario to have an automated test, and constitution Principle II (Test-First, non-negotiable) requires tests to be written and **seen to fail** before the implementation. In every story, the "Tests" tasks come before the "Implementation" tasks; run each new test and confirm it fails (red) before starting the implementation task that makes it pass (green).

**Organization**: One phase per user story, in priority order. Each story is delivered as one stacked pull request (constitution, Development Workflow); Setup and Foundational tasks ship in the US1 pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: User story the task belongs to (US1…US5)
- Exact copy, roles, accessible names and focus targets come from [contracts/catalog-page-ui.md](./contracts/catalog-page-ui.md) (the "UI contract"); function signatures from [contracts/catalog-modules.md](./contracts/catalog-modules.md) (the "module contract"); field rules from [data-model.md](./data-model.md); decisions R-xx from [research.md](./research.md).

## Path Conventions

Single project at the repository root: logic in `src/catalog/`, UI in `src/features/catalog/`, unit and component tests colocated as `*.test.ts(x)`, end-to-end tests in `tests/e2e/` (plan.md "Project Structure").

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Test infrastructure every story uses.

- [X] T001 Delete the manual screenshot probe `tests/e2e/zz-manual-v3.spec.ts` (research R-13); confirm `npm run test:e2e` still runs the remaining `tests/e2e/home.spec.ts`
- [X] T002 [P] Extend `src/test/setup.ts`: add a minimal `HTMLDialogElement.prototype.showModal`/`close` polyfill when missing (sets/removes the `open` attribute, `close()` dispatches a `close` event) per research R-04, and call `localStorage.clear()` in the existing `afterEach` so component tests start from a first visit
- [X] T003 [P] Create `tests/e2e/helpers/catalog.ts` exporting: `STORAGE_KEY = "library-catalog"`; `seedCatalog(page, books)` and `seedRaw(page, value)` that write `localStorage` via `page.addInitScript` before navigation (research R-14); `validIsbn13(n: number)` that returns a check-digit-valid ISBN-13 (same algorithm as quickstart V3); `makeBooks(count)` returning `count` valid books; `expectNoA11yViolations(page)` (AxeBuilder with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, expecting `[]`); `expectNoHorizontalScroll(page)` (`scrollWidth <= innerWidth`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, ISBN rules and sample data used by every story (storage needs `isValidIsbn` to decide whether stored data is readable).

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 [P] Create `src/catalog/types.ts` with `Book`, `BookFields`, `BookFormValues`, `BookField` and `ValidationResult` exactly as typed in `data-model.md` (`Book.id`, `Book.title`, `Book.author`, `Book.isbn`, `Book.year` as `number | null`, `Book.copies`; `BookFormValues` fields all `string`); no runtime code
- [X] T005 [P] Write failing unit tests in `src/catalog/isbn.test.ts` for `normalizeIsbn` and `isValidIsbn` covering every "Required cases" entry in the module contract `isbn.ts` section, plus spaces as separators (`978 0 13 468599 1`) and the spec edge case that `978-0-13-468599-1` and `9780134685991` normalise to the same value; run and see them fail
- [X] T006 Implement `src/catalog/isbn.ts` (`normalizeIsbn`, `isValidIsbn`) per the module contract and research R-06, enforcing the ISBN rule of `data-model.md` `Book.isbn` (valid ISBN-10 or ISBN-13 after normalisation); make T005 pass
- [X] T007 [P] Create `src/catalog/sampleBooks.ts` exporting `SAMPLE_BOOKS: readonly Book[]` with the six books, ids, ISBNs (as displayed), years and copies from the table in research R-11

**Checkpoint**: `npm run typecheck` and `npm run test:unit` pass; user story work can begin.

---

## Phase 3: User Story 1 - Browse the book catalog (Priority: P1) 🎯 MVP

**Goal**: The home page becomes "Library Catalog" and lists every book, sorted by title, with all five details; sample books on first visit, persisted catalog on reload, empty state for a stored empty catalog, samples for unreadable data.

**Independent Test**: Fresh browser → six sample books sorted A→Z with title, author, ISBN, year ("Not known" for The Mythical Man-Month) and copies; reload → same; stored `{"version":1,"books":[]}` → "The catalog has no books yet."; stored `{oops` → sample books.

### Tests for User Story 1 ⚠️ write first, see them fail

- [X] T008 [P] [US1] Write failing tests for `sortBooks` in `src/catalog/catalog.test.ts`: case-insensitive title order (`apple` before `Banana`), ties ordered by author then id, input array not mutated
- [X] T009 [P] [US1] Write failing tests in `src/catalog/storage.test.ts` using an in-memory `Storage` fake: `loadCatalog` returns `missing` when the key is absent; `stored` with books for a valid envelope; `stored` with `[]` for an empty envelope (US1-AS3); `unreadable` for invalid JSON, a bare array, `version: 2`, a non-array `books`, any book failing one rule of `data-model.md` `Book` (one case per field: `Book.id` empty, `Book.title` blank, `Book.author` blank, `Book.isbn` bad check digit, `Book.year` `999`/`1.5`/`"2001"`, `Book.copies` `0`/`1.5`), duplicate ids, and a `getItem` that throws (US1-AS4, edge case "partly damaged"); a book with a future `Book.year` still loads (data-model "Stored form"); `saveCatalog` writes `{version: 1, books}` under `library-catalog` and does not throw when `setItem` throws; every `SAMPLE_BOOKS` entry passes `isBook`, ids and normalised ISBNs are distinct, and at least one has `year: null`
- [X] T010 [P] [US1] Write failing tests in `src/catalog/useCatalog.test.tsx` (`renderHook`): first visit returns `SAMPLE_BOOKS`; a stored catalog returns its books (US1-AS2); a stored empty catalog returns `[]` (US1-AS3); unreadable data returns `SAMPLE_BOOKS` and leaves the stored value untouched (research R-02)
- [X] T011 [P] [US1] Write failing tests in `src/features/catalog/BookListItem.test.tsx`: renders the title as a level-3 heading and a description list with terms Author, ISBN, Year, Copies and their values; ISBN shown as entered; a `null` year shows `Not known` (US1-AS5)
- [X] T012 [P] [US1] Write failing tests in `src/features/catalog/BookList.test.tsx`: renders one `listitem` per book in the order given; with no books renders `The catalog has no books yet.` and no list
- [X] T013 [P] [US1] Write failing tests in `src/features/catalog/CatalogPage.test.tsx` (browse): level-1 heading `Book catalog`; level-2 heading `Books (6)` on first visit; list items in sorted title order (US1-AS1); with a stored empty catalog the empty-state message shows and no sample books (US1-AS3)
- [X] T014 [P] [US1] Update `src/App.test.tsx` to the new shell (UI contract "Page shell"): banner text `Library Catalog`, exactly one level-1 heading `Book catalog` (inside main), footer contains `© Library Catalog`; remove the welcome-text assertions
- [X] T015 [P] [US1] Update `tests/e2e/home.spec.ts`: page title `Library Catalog`, banner `Library Catalog`, main `h1` `Book catalog`, footer visible, 320 px and 1280 px without horizontal scroll, axe scan, no focus trap; remove the welcome-text assertions; use helpers from `tests/e2e/helpers/catalog.ts`
- [X] T016 [P] [US1] Write failing `tests/e2e/catalog-browse.spec.ts`: US1-AS1 (fresh context → six sample titles in sorted order, each with its five details, footer present); US1-AS2 (reload → same titles in same order); US1-AS3 (`seedCatalog(page, [])` → empty-state message, still empty after reload); US1-AS4 (`seedRaw(page, "{oops")` → sample books); 320 px with a seeded book whose title and author are 200+ characters → no horizontal scroll; axe scan on the populated and empty catalog (SC-006)

### Implementation for User Story 1

- [X] T017 [P] [US1] Implement `sortBooks` in `src/catalog/catalog.ts` per the module contract and research R-09 (`Intl.Collator("en", {sensitivity: "base"})`, then author, then id); make T008 pass
- [X] T018 [US1] Implement `src/catalog/storage.ts` (`STORAGE_KEY`, `isBook`, `loadCatalog`, `saveCatalog`) per the module contract and the "Stored form" and "Load states" sections of `data-model.md`; `isBook` enforces `data-model.md` `Book.id`, `Book.title`, `Book.author`, `Book.isbn` (via `isValidIsbn`), `Book.year` and `Book.copies`, narrowed for stored data to skip the current-year and uniqueness checks as data-model "Stored form" states; parse from `unknown` with no casts (Principle I); every storage access inside `try` (depends on T006, T007); make T009 pass
- [X] T019 [US1] Implement `src/catalog/useCatalog.ts` returning `{ books }` with a lazy `useState` initialiser from `loadCatalog()` (`stored` → its books; `missing`/`unreadable` → `SAMPLE_BOOKS`), per the module contract (mutations come in US2/US4/US5); make T010 pass
- [X] T020 [P] [US1] Implement `src/features/catalog/BookListItem.tsx` (`<li>` with `h3` title and `<dl>` per the UI contract "Main area" item 4; `break-words` on title and values; `Not known` for a null `Book.year` per `data-model.md`); make T011 pass
- [X] T021 [US1] Implement `src/features/catalog/BookList.tsx` (`<ul>` of `BookListItem`, or the empty-catalog paragraph when there are no books); make T012 pass
- [X] T022 [US1] Implement `src/features/catalog/CatalogPage.tsx`: calls `useCatalog()`, renders `h1` `Book catalog` and a `section` labelled by `h2` `Books (<n>)` (`tabIndex={-1}`, ref kept for later focus moves) containing `BookList` with `sortBooks(books)`; mobile-first Tailwind layout with the same container widths as the shell; make T013 pass
- [X] T023 [US1] Wire the shell: `src/App.tsx` renders `CatalogPage` inside `<main>` in place of the welcome content; `src/components/SiteHeader.tsx` text `Library Catalog`; `src/components/SiteFooter.tsx` text `© Library Catalog`; `index.html` `<title>Library Catalog</title>` (research R-12); make T014, T015 and T016 pass
- [X] T024 [US1] Run `npm run typecheck && npm run lint && npm run test:unit && npm run test:e2e && npm run build`; all must pass before the US1 pull request

**Checkpoint**: US1 is fully functional and testable on its own; open the US1 pull request.

---

## Phase 4: User Story 2 - Add a book (Priority: P2)

**Goal**: An "Add book" button opens a modal form; invalid input is blocked with a message next to each invalid field and focus on the first; a valid save adds the book in sorted position and persists it; Cancel and Escape discard.

**Independent Test**: Add "Domain-Driven Design" / Eric Evans / `978-0-321-12521-7` / 2003 / 2 → listed in sorted position, survives reload, focus on "Add book". Saving an empty form shows Title, Author and ISBN messages at once with focus on Title. ISBN `9780134685991` → duplicate message. Escape in a partly filled form → nothing added, focus on "Add book".

### Tests for User Story 2 ⚠️ write first, see them fail

- [X] T025 [P] [US2] Write failing tests in `src/catalog/validation.test.ts` for `validateBookInput` and `validateField` with a fixed `currentYear: 2026`, asserting the exact messages from research R-07: title and author empty or only spaces (US2-AS2); ISBN empty, wrong check digit, wrong length (US2-AS3); duplicate of another book's ISBN including different hyphen/space formatting and lower-case `x` (US2-AS4, edge case); year `2026` valid, `2027`, `999`, `0999`, `20266`, `20a6` invalid, empty valid → `null` (US2-AS5); copies `1` valid, empty, `0`, `-1`, `1.5`, `abc` invalid (US2-AS6); several invalid fields reported together (US2-AS7); valid input returns trimmed title/author/ISBN and numeric year/copies; with `editingId` set, the book's own ISBN is not a duplicate but another book's is (US4-AS3, US4-AS4)
- [X] T026 [P] [US2] Add failing tests to `src/catalog/useCatalog.test.tsx` for `addBook`: returns the new book with a non-empty id not equal to any existing id; the book is in `books`; storage holds `{version: 1, books}` including it (FR-005); when `setItem` throws, the book is still in `books` (edge case "storage unavailable")
- [X] T027 [P] [US2] Write failing tests in `src/features/catalog/BookFormDialog.test.tsx` (add mode): dialog named `Add book`; fields labelled per the UI contract with `Copies` defaulting to `1`; focus on `Title` on open; `Save` with empty fields shows messages for Title, Author and ISBN at the same time, each input has `aria-invalid="true"` and `toHaveAccessibleDescription(<message>)`, focus moves to `Title`, `onSave` not called (US2-AS2, AS7, FR-015); after a failed save, typing a valid title clears its message; `Cancel` calls `onCancel`; firing a `cancel` event on the dialog (Escape) calls `onCancel`; valid input calls `onSave` with parsed `BookFields`
- [X] T028 [P] [US2] Add failing add-flow tests to `src/features/catalog/CatalogPage.test.tsx`: click `Add book`, fill valid values, `Save` → dialog gone, new title at its sorted position, stored in `localStorage`, focus on `Add book`, status region text `Added “<title>”.` (US2-AS1, FR-020); duplicate ISBN of a sample book → message on ISBN, catalog and storage unchanged (US2-AS4, SC-004); `Cancel` and dialog `cancel` event after typing → no dialog, catalog unchanged, focus on `Add book` (US2-AS8)
- [X] T029 [P] [US2] Write failing `tests/e2e/catalog-add.spec.ts`: US2-AS1 (add valid book via keyboard only, appears in sorted position, survives reload); US2-AS4 (ISBN `9780134685991` → duplicate message, nothing added); US2-AS7 (Save on empty form → all messages visible, focus on Title, axe scan with errors shown); US2-AS8 (type in Title, press Escape → dialog closed, focus on `Add book`, nothing added); axe scan with the empty form open (SC-006); at 320 px with the form open → no horizontal scroll and Save reachable by scrolling inside the dialog (FR-021)

### Implementation for User Story 2

- [X] T030 [P] [US2] Implement `src/catalog/validation.ts` (`validateBookInput`, `validateField`) per the module contract, research R-07 (messages, ISBN error precedence) and `data-model.md` `BookFormValues.title`, `BookFormValues.author`, `BookFormValues.isbn` (uniqueness against other books via `normalizeIsbn`, skipping `editingId`), `BookFormValues.year` and `BookFormValues.copies`; make T025 pass
- [X] T031 [US2] Add `addBook(fields)` to `src/catalog/useCatalog.ts`: creates `data-model.md` `Book.id` with `crypto.randomUUID()` (research R-10), appends, sets state and calls `saveCatalog` once with the next array; returns the new book; make T026 pass
- [X] T032 [P] [US2] Create `src/features/catalog/TextField.tsx`: visible `<label>` + `type="text"` input (optional `inputMode`), and when `error` is set, `aria-invalid="true"`, `aria-describedby` to a message `<p>` below the input in `text-red-700` (research R-08); forwards a ref to the input for focus; visible `focus-visible` outline
- [X] T033 [P] [US2] Create `src/features/catalog/Modal.tsx`: wraps `<dialog>` with `aria-labelledby` its heading id; calls `showModal()` on mount and `close()` on unmount; on the `cancel` event calls `preventDefault()` and `onCancel` (research R-04); Tailwind sizing and backdrop per UI contract "Layout and styling"
- [X] T034 [US2] Implement `src/features/catalog/BookFormDialog.tsx` in add mode: `Modal` titled `Add book`, `<form noValidate>` with the five `TextField`s in contract order (`Copies` initial `1`, year and copies `inputMode="numeric"`), `Save` and `Cancel`; on submit calls `validateBookInput` with `currentYear = new Date().getFullYear()`, shows errors and focuses the first invalid field, or calls `onSave(value)`; after a failed save re-validates each field on change via `validateField`; focus on `Title` when opened (depends on T030, T032, T033); make T027 pass
- [X] T035 [US2] Extend `src/features/catalog/CatalogPage.tsx`: `Add book` button (ref kept); `dialog` state `null | {kind: "add"}` from data-model "View state"; renders `BookFormDialog` when open; on save calls `addBook`, closes, sets the announcement and focuses `Add book` after the dialog unmounts (research R-05); on cancel closes and focuses `Add book`; always-rendered visually hidden `role="status"` announcement region (UI contract item 5); make T028 and T029 pass
- [X] T036 [US2] Run the full gate (`typecheck`, `lint`, `test:unit`, `test:e2e`, `build`); all must pass before the US2 pull request

**Checkpoint**: US1 and US2 both work; open the US2 pull request, stacked on US1.

---

## Phase 5: User Story 3 - Search the catalog (Priority: P3)

**Goal**: A labelled search field narrows the list by title or author, case-insensitively, on every keystroke, with a distinct announced "no results" message.

**Independent Test**: Type `CLEAN` → only Clean Code; `fowler` → only Refactoring; `zzz` → `No books match “zzz”.`; clear → all books.

### Tests for User Story 3 ⚠️ write first, see them fail

- [X] T037 [P] [US3] Add failing tests for `filterBooks` to `src/catalog/catalog.test.ts`: title substring in any case (US3-AS1); author substring (US3-AS2); no match → `[]`; empty and spaces-only query → all books (US3-AS4, edge case); leading/trailing spaces ignored; input order preserved
- [X] T038 [P] [US3] Add failing search tests to `src/features/catalog/CatalogPage.test.tsx`: searchbox labelled `Search by title or author`; typing narrows the list on each keystroke and keeps title order (US3-AS1, AS2); no match → `role="status"` with `No books match “<query>”.` and no empty-catalog message, `h2` still shows the total count (US3-AS3); clearing shows all books (US3-AS4); with a search active, adding a non-matching book leaves it hidden while `Books (<n>)` increases (edge case "searching while the catalog changes")
- [X] T039 [P] [US3] Write failing `tests/e2e/catalog-search.spec.ts`: US3-AS1 to AS4 against the sample books; axe scan in the no-results state (SC-006); SC-003: `seedCatalog(page, makeBooks(200))`, type one character and assert the list has narrowed within 500 ms (`expect(...).toHaveCount(n, { timeout: 500 })`)

### Implementation for User Story 3

- [X] T040 [P] [US3] Implement `filterBooks` in `src/catalog/catalog.ts` per the module contract and research R-09; make T037 pass
- [X] T041 [P] [US3] Create `src/features/catalog/SearchField.tsx`: visible label `Search by title or author`, `<input type="search">`, controlled `value`/`onChange`, full width on mobile
- [X] T042 [US3] Extend `src/features/catalog/CatalogPage.tsx` and `src/features/catalog/BookList.tsx`: `query` state; render `SearchField` and `Add book` on one row from `sm` (UI contract "Layout"); pass `filterBooks(sortBooks(books), query)` to `BookList`, plus the total count and trimmed query so `BookList` shows the empty-catalog message, the no-results `role="status"` message or the list per the data-model view-state table; make T038 and T039 pass
- [X] T043 [US3] Run the full gate; all must pass before the US3 pull request

**Checkpoint**: US1–US3 work; open the US3 pull request, stacked on US2.

---

## Phase 6: User Story 4 - Edit a book (Priority: P4)

**Goal**: Each book has an Edit button that opens the same form prefilled; a valid save updates and re-sorts the book and persists it; Cancel and Escape leave it unchanged.

**Independent Test**: Edit Refactoring, set copies to 5, save → updated, re-sorted, persisted; focus on `Edit Refactoring`. Change its ISBN to `9780132350884` → duplicate message. Save Clean Code unchanged → no duplicate error. Cancel → unchanged, focus on its Edit button.

### Tests for User Story 4 ⚠️ write first, see them fail

- [X] T044 [P] [US4] Add failing tests for `updateBook` to `src/catalog/useCatalog.test.tsx`: replaces the fields of the matching id and keeps the id; persists; unknown id is a no-op
- [X] T045 [P] [US4] Add failing edit-mode tests to `src/features/catalog/BookFormDialog.test.tsx`: dialog named `Edit <title>`; inputs prefilled from the book with a `null` year shown as empty (US4-AS1); focus on `Title`; saving unchanged values calls `onSave` (own ISBN not a duplicate, US4-AS3); another book's ISBN → duplicate message, `onSave` not called (US4-AS4)
- [X] T046 [P] [US4] Add failing tests to `src/features/catalog/BookListItem.test.tsx`: a button named `Edit <title>` with visible text `Edit` calls `onEdit` with the book id
- [X] T047 [P] [US4] Add failing edit-flow tests to `src/features/catalog/CatalogPage.test.tsx`: change a title so it sorts elsewhere and save → list re-sorted, stored, focus on `Edit <new title>` (US4-AS2); with a search active, edit a book so it no longer matches → it disappears and focus moves to the `Books (<n>)` heading (research R-05); invalid change → messages, catalog unchanged (US4-AS4); Cancel and dialog `cancel` event → unchanged, focus on that book's `Edit` button (US4-AS5)
- [X] T048 [P] [US4] Write failing `tests/e2e/catalog-edit.spec.ts`: US4-AS1 (open edit for Refactoring, fields prefilled, focus in Title); US4-AS2 (change copies and title, save, re-sorted, survives reload); US4-AS5 (Escape → unchanged, focus on `Edit <title>`); axe scan with the edit form open

### Implementation for User Story 4

- [X] T049 [US4] Add `updateBook(id, fields)` to `src/catalog/useCatalog.ts` (keeps `data-model.md` `Book.id`; persists once; unknown id no-op); make T044 pass
- [X] T050 [P] [US4] Extend `src/features/catalog/BookFormDialog.tsx` with an edit mode: optional `book` prop sets the heading `Edit <title>`, initial values from the book (`Book.year` `null` → `""`, numbers as strings), and passes `editingId = book.id` to validation; make T045 pass
- [X] T051 [P] [US4] Add the `Edit` button to `src/features/catalog/BookListItem.tsx` (`aria-label="Edit <title>"`, visible text `Edit`, `onEdit(id)`, a ref callback so the page can focus it); make T046 pass
- [X] T052 [US4] Extend `src/features/catalog/CatalogPage.tsx` (and pass-through props in `BookList.tsx`): `dialog` state `{kind: "edit", bookId}`; a ref map from book id to its Edit button; on save calls `updateBook`, closes, then focuses that book's Edit button or, if it is no longer rendered, the `Books (<n>)` heading; on cancel focuses the Edit button (UI contract "Focus after closing"); make T047 and T048 pass
- [X] T053 [US4] Run the full gate; all must pass before the US4 pull request

**Checkpoint**: US1–US4 work; open the US4 pull request, stacked on US3.

---

## Phase 7: User Story 5 - Remove a book (Priority: P5)

**Goal**: Each book has a Remove button that opens a confirmation naming the book; confirming removes and persists; cancelling keeps it.

**Independent Test**: Remove Clean Code → Cancel → still listed, focus on `Remove Clean Code`; Remove → confirm → gone after reload, focus on `Books (5)`. Remove every book → empty state that survives reload.

### Tests for User Story 5 ⚠️ write first, see them fail

- [X] T054 [P] [US5] Add failing tests for `removeBook` to `src/catalog/useCatalog.test.tsx`: removes the matching book; persists; removing the last book stores `[]`; unknown id is a no-op
- [X] T055 [P] [US5] Write failing tests in `src/features/catalog/ConfirmRemoveDialog.test.tsx`: dialog named `Remove book?` with body `Remove “<title>” by <author> from the catalog?` (US5-AS1); focus on `Cancel` on open; `Remove` calls `onConfirm`; `Cancel` and the dialog `cancel` event call `onCancel`
- [X] T056 [P] [US5] Add failing tests to `src/features/catalog/BookListItem.test.tsx`: a button named `Remove <title>` with visible text `Remove` calls `onRemove` with the book id
- [X] T057 [P] [US5] Add failing remove-flow tests to `src/features/catalog/CatalogPage.test.tsx`: confirm → book gone, stored, focus on `Books (<n>)` heading, status text `Removed “<title>”.` (US5-AS2); Cancel and dialog `cancel` event → still listed, focus on its `Remove` button (US5-AS3); removing the only book → empty-catalog message (US5-AS4); while a dialog is open, no second dialog is rendered (edge case "only one form at a time")
- [X] T058 [P] [US5] Write failing `tests/e2e/catalog-remove.spec.ts`: US5-AS1 (confirmation names the book, focus inside); US5-AS2 (confirm → gone after reload); US5-AS3 (Escape → still listed, focus on `Remove <title>`); US5-AS4 (seed one book, remove it → empty state, still empty after reload); axe scan with the confirmation open; with the confirmation open, `Add book` cannot be activated (modal background is inert)

### Implementation for User Story 5

- [X] T059 [US5] Add `removeBook(id)` to `src/catalog/useCatalog.ts` (persists once; unknown id no-op); make T054 pass
- [X] T060 [P] [US5] Implement `src/features/catalog/ConfirmRemoveDialog.tsx` on `Modal` per UI contract "Remove confirmation dialog" (red `Remove` button, `Cancel` focused on open); make T055 pass
- [X] T061 [P] [US5] Add the `Remove` button to `src/features/catalog/BookListItem.tsx` (`aria-label="Remove <title>"`, visible text `Remove`, `onRemove(id)`, ref callback); make T056 pass
- [X] T062 [US5] Extend `src/features/catalog/CatalogPage.tsx` (and pass-through props in `BookList.tsx`): `dialog` state `{kind: "remove", bookId}`; a ref map for Remove buttons; on confirm calls `removeBook`, closes, sets the announcement and focuses the `Books (<n>)` heading; on cancel focuses that book's Remove button (UI contract "Focus after closing"); make T057 and T058 pass
- [X] T063 [US5] Run the full gate; all must pass before the US5 pull request

**Checkpoint**: All five stories work; open the US5 pull request, stacked on US4.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Documentation and final verification across stories (ship in the US5 pull request).

- [X] T064 [P] Update `README.md`: describe the Library Catalog, that data lives in this browser's `localStorage` under `library-catalog`, and how to reset it (clear site data)
- [X] T065 [P] Check traceability: every row of the plan.md "Acceptance-scenario traceability" table has a passing test with that scenario id (e.g. `US2-AS4`) in its test name in `src/**/*.test.ts(x)` or `tests/e2e/*.spec.ts`; add any missing test
- [X] T066 Check constitution compliance across `src/`: no `any`, no new runtime dependency in `package.json`, `src/index.css` is still the only stylesheet, components remain single-responsibility
- [X] T067 Run `specs/002-library-book-catalog/quickstart.md` V1 (full gate), V2 (manual walkthrough) and V3 (200-book search) and record any deviation — V1 run in full (all five scripts exit 0); V2 and V3 steps are covered by the Playwright specs (each V2 row maps to a US-AS test; V3 is the SC-003 test) plus screenshots at 320 px and 1280 px. A person has not walked through V2 by hand.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: after Setup; blocks all stories.
- **US1 (Phase 3)**: after Foundational.
- **US2 → US5 (Phases 4–7)**: each after the previous story, because every story's pull request stacks on the previous one (constitution) and the stories extend the same files (`CatalogPage.tsx`, `useCatalog.ts`, `BookListItem.tsx`).
- **Polish (Phase 8)**: after US5.

### User Story Dependencies

- **US1 (P1)**: Foundational only.
- **US2 (P2)**: US1 (list and page to add into).
- **US3 (P3)**: US1; its "search stays applied after add" test (T038) also uses US2's add flow.
- **US4 (P4)**: US2 (reuses `BookFormDialog`, `Modal`, `TextField`, validation).
- **US5 (P5)**: US2 (reuses `Modal`); independent of US3/US4 functionally.

### Within Each User Story

- Test tasks first; run them and see them fail.
- Logic (`src/catalog/`) before components; components before `CatalogPage` wiring.
- The story's gate task last; the story is done only when the whole gate passes.

### Parallel Opportunities

- Setup: T002 and T003.
- Foundational: T004, T005 and T007 in parallel; T006 after T005.
- Within each story, all test tasks marked [P] touch different files and can be written in parallel; implementation tasks marked [P] likewise.

---

## Parallel Example: User Story 1

```bash
# Write all US1 tests together (different files), then confirm they fail:
Task: "T008 sortBooks tests in src/catalog/catalog.test.ts"
Task: "T009 storage tests in src/catalog/storage.test.ts"
Task: "T010 useCatalog tests in src/catalog/useCatalog.test.tsx"
Task: "T011 BookListItem tests in src/features/catalog/BookListItem.test.tsx"
Task: "T012 BookList tests in src/features/catalog/BookList.test.tsx"
Task: "T013 CatalogPage browse tests in src/features/catalog/CatalogPage.test.tsx"
Task: "T014 App shell tests in src/App.test.tsx"
Task: "T015 home e2e in tests/e2e/home.spec.ts"
Task: "T016 browse e2e in tests/e2e/catalog-browse.spec.ts"

# Then independent implementation tasks:
Task: "T017 sortBooks in src/catalog/catalog.ts"
Task: "T020 BookListItem in src/features/catalog/BookListItem.tsx"
```

## Parallel Example: User Story 2

```bash
Task: "T025 validation tests in src/catalog/validation.test.ts"
Task: "T027 BookFormDialog tests in src/features/catalog/BookFormDialog.test.tsx"
Task: "T029 add e2e in tests/e2e/catalog-add.spec.ts"
# then
Task: "T030 validation.ts"
Task: "T032 TextField.tsx"
Task: "T033 Modal.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 Setup → Phase 2 Foundational.
2. Phase 3 US1, test-first.
3. **Stop and validate**: run the gate and quickstart V2 steps 1, 2, 12 (seeded empty) and 13. The app already replaces the placeholder page with a persistent, accessible catalog.
4. Open the US1 pull request.

### Incremental Delivery

Each later story adds one capability, passes the full gate, and is one stacked pull request: US2 (add) → US3 (search) → US4 (edit) → US5 (remove) + polish. Earlier stories' tests keep running, so regressions surface in the story that causes them.

---

## Notes

- [P] tasks touch different files and do not depend on an unfinished task.
- Tests query by role, label or text only (Principle II); jsdom has no real `showModal`, so Escape is tested in components by dispatching a `cancel` event on the dialog and for real in Playwright.
- Name tests with their scenario id (e.g. `"US2-AS7 shows every error and focuses the first invalid field"`) so T065 can verify traceability mechanically.
- Commit after each green step; do not commit a red test without its story's implementation in the same pull request.
