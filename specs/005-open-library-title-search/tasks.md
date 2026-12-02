---

description: "Task list for Find a Book on Open Library by Title or Author"
---

# Tasks: Find a Book on Open Library by Title or Author

**Input**: Design documents from `specs/005-open-library-title-search/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: REQUIRED. FR-013 requires every acceptance scenario to have an automated test that never contacts the real Open Library or loads real cover images, and constitution Principle II (Test-First, non-negotiable) requires tests to be written and **seen to fail** before the implementation. In every phase, the "Tests" tasks come before the "Implementation" tasks; run each new test and confirm it fails (red) before starting the task that makes it pass (green).

**Organization**: One user story (US1, P1; GitHub story #18, epic #15), delivered as one pull request stacked on feature 004 (constitution, Development Workflow). Setup and foundational tasks ship in the same pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: User story the task belongs to (US1)
- Exact copy, roles, accessible names, focus targets and layout come from [contracts/search-ui.md](./contracts/search-ui.md) (the "UI contract"); signatures and test helpers from [contracts/search-modules.md](./contracts/search-modules.md) (the "module contract"); types, field rules and state transitions from [data-model.md](./data-model.md); decisions R-xx from [research.md](./research.md).

## Path Conventions

Single project at the repository root: logic in `src/catalog/`, UI in `src/features/catalog/`, unit and component tests colocated as `*.test.ts(x)`, end-to-end tests in `tests/e2e/`, recorded Open Library answers in `tests/fixtures/open-library/` (plan.md "Project Structure").

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Recorded answers and the e2e router the new tests use (research R-11). No dependency or config change (plan "Runtime dependency justification").

- [ ] T001 [P] Create `tests/fixtures/open-library/search-refactoring.json`: `{ "numFound": <a number above 10>, "docs": [...] }` with **exactly 10** documents using only the fields `key`, `title`, `author_name`, `first_publish_year`, `isbn`, `cover_i` (module contract › "External interface"), each `key` of the form `/works/OL{digits}W`. Document 1 is `"Refactoring"`, `author_name` `["Martin Fowler", "Kent Beck"]`, `first_publish_year` 1999, `isbn` `["0201485672", "9780201485677"]` (ISBN-10 first, to prove the ISBN-13 is preferred), a positive integer `cover_i`. The other nine cover every shape in data-model.md › "Source document → SearchResult": one with only valid ISBN-10s (check each with `isValidIsbn` from `src/catalog/isbn.ts`), one with no `isbn`, one whose `isbn` holds only invalid entries (e.g. `["123", "9780201485678"]`), one without `author_name`, one without `first_publish_year`, one without `cover_i`, one with three authors, and one with a very long title (≥ 150 characters, with long unbroken words) and a long author list (AS14); the rest are ordinary docs with valid ISBN-13s
- [ ] T002 [P] Create `tests/fixtures/open-library/search-empty.json`: `{ "numFound": 0, "docs": [] }`
- [ ] T003 [P] Create `tests/fixtures/open-library/refactoring.json`: a Books API answer keyed `"ISBN:9780201485677"` shaped like the existing `clean-code.json`, with a title **different** from the search result (e.g. "Refactoring: Improving the Design of Existing Code") and one author (e.g. "Martin Fowler") so tests can prove Title and Author stay as picked (research R-06), `publish_date` "1999", `number_of_pages`, one publisher and a `key` `/books/OL{digits}M` so 004 extras are produced
- [ ] T004 [P] Extend `tests/e2e/helpers/openLibrary.ts` per the module contract › "Test helpers": add `"search-refactoring"`, `"search-empty"`, `"refactoring"` to `FixtureName`; add `mockOpenLibraryRoutes(page, { search?, books? })` that routes `https://openlibrary.org/**`, dispatches by pathname (`/search.json` → `search` handler, `/api/books` → `books` handler; each handler receives `(route, call)` and may fulfil, abort or never answer), aborts every other Open Library request and any request whose handler is missing, and returns `{ searchCalls(): number; bookCalls(): number; searchUrls(): string[] }`; leave `mockOpenLibrary` unchanged

**Checkpoint**: `npm run typecheck` and `npm run lint` pass; existing unit and e2e tests unchanged and green.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared helpers the search module imports: exported ISBN validators (research R-04) and the `fetchJson` extraction from the 003 lookup (research R-02). The `fetchJson` refactor has its own red → green → refactor step, guarded by the unchanged `lookupIsbn` tests (plan "Post-design notes", risk 2).

**⚠️ CRITICAL**: The search module (T020) depends on this phase.

### Tests (write first, confirm they FAIL)

- [ ] T005 [P] Extend `src/catalog/isbn.test.ts`: import `isValidIsbn10` and `isValidIsbn13` (not exported yet) and assert: `isValidIsbn13("9780201485677")` true, `isValidIsbn13("9780201485678")` false (bad check digit), `isValidIsbn10("0201485672")` true, `isValidIsbn10("080442957X")` true (normalised `X` check digit), `isValidIsbn10("0201485673")` false, wrong lengths and the other length's valid value (`isValidIsbn10("9780201485677")`, `isValidIsbn13("0201485672")`) false
- [ ] T006 [P] Add `describe("fetchJson")` to `src/catalog/openLibrary.test.ts` (function does not exist yet) with an injected `fetchFn` and a small `timeoutMs`, per data-model.md › "FetchJsonOutcome" and research R-02: a 2xx JSON answer → `{ kind: "ok", body }`; [AS11] `fetchFn` rejects → `unreachable`; non-2xx (e.g. 500) → `unreachable`; 2xx with a body that is not JSON → `unreachable`; [AS12] `fetchFn` never settles within `timeoutMs` → `timeout`; caller aborts the passed `signal` → `cancelled`; an already-aborted signal → `cancelled` without a fetch; the request carries `Accept: application/json`; the promise never rejects. Do **not** change any existing `describe("lookupIsbn")` test
- [ ] T007 Run `npx vitest run src/catalog/isbn.test.ts src/catalog/openLibrary.test.ts`; confirm the T005/T006 tests fail for the expected reason (missing export) and every pre-existing `lookupIsbn` test passes (baseline for the refactor)

### Implementation

- [ ] T008 [P] Export the existing `isValidIsbn10` and `isValidIsbn13` in `src/catalog/isbn.ts` (module contract; parameter renamed `normalized` if desired, bodies unchanged); make T005 pass
- [ ] T009 [P] In `src/catalog/openLibrary.ts`, add exported `FetchJsonOutcome` (data-model.md `FetchJsonOutcome.kind`) and `fetchJson(url, { signal?, fetchFn?, timeoutMs? })` by **moving** the abort/timeout block out of `lookupIsbn` (keep the `TIMED_OUT` / `CALLER_ABORTED` first-cause rule; default `timeoutMs` = `LOOKUP_TIMEOUT_MS`; never rejects); reimplement `lookupIsbn` on `fetchJson`, mapping `timeout` → `unreachable` so `LookupOutcome` and its signature are unchanged; make T006 pass
- [ ] T010 Run `npm run test:unit`; every T005/T006 test and every pre-existing test (in particular all `lookupIsbn` and `useIsbnLookup` tests, unedited) passes; refactor while green

**Checkpoint**: Foundation ready; `npm run typecheck`, `npm run lint` and `npm run test:unit` pass; 003 lookup behaviour unchanged.

---

## Phase 3: User Story 1 - Find a book on Open Library by title or author (Priority: P1) 🎯 MVP

**Goal**: The add form offers a **Search Open Library** disclosure with a "Title or author" field; after a 400 ms pause with ≥ 3 trimmed characters one `search.json` request is sent (older ones aborted), up to 10 results are listed as buttons with a decorative small cover or placeholder, title, authors and first published year, and a polite status line announces "N results" or one of three distinct failure messages. Choosing a result fills Title, Author and ISBN (first valid ISBN-13, else ISBN-10), runs the unchanged 003 lookup and applies only the year and 004 extras from it; a result without an ISBN fills Title and Author, clears the ISBN and shows a hand-entry notice. Nothing is saved until **Save**.

**Independent Test**: With `mockOpenLibraryRoutes` answering `search-refactoring.json` and `refactoring.json` and `mockCovers`, open **Add book**, choose **Search Open Library**, type "refactoring fowler": one `search.json` call after the pause, 10 result buttons, "10 results" announced. Pick **Refactoring** with the keyboard: Title "Refactoring", Author "Martin Fowler, Kent Beck", ISBN 9780201485677, Year 1999 from the lookup, storage unchanged until **Save**. Repeat with the no-ISBN result, `search-empty.json`, an aborted search and a never-answered search (`page.clock`), and confirm each message and that the form still saves by hand.

### Tests for User Story 1 (write first, confirm they FAIL) ⚠️

- [ ] T011 [P] [US1] Write `src/catalog/openLibrarySearch.test.ts` (module does not exist yet), loading fixtures from `tests/fixtures/open-library/`: [AS2] `searchUrl("refactoring fowler")` is `https://openlibrary.org/search.json?q=refactoring+fowler&fields=key%2Ctitle%2Cauthor_name%2Cfirst_publish_year%2Cisbn%2Ccover_i&limit=10` (or the equivalent `URLSearchParams` encoding — assert via `new URL(...).searchParams`), and `&`, `#`, `+` and non-ASCII text are encoded; constants `SEARCH_MIN_LENGTH` 3, `SEARCH_DEBOUNCE_MS` 400, `SEARCH_LIMIT` 10; [AS6] `pickIsbn(["0201485672", "9780201485677"])` → `"9780201485677"`; [AS7] `pickIsbn` with only valid ISBN-10s → the first one; hyphenated entries are normalised; invalid entries skipped (`["123", "9780201485678"]` → `undefined`); non-array → `undefined`; `toSearchResult` follows every row of data-model.md › "Source document → SearchResult" (title trimmed; missing/empty/non-string title → `null`; edge case authors joined `", "`, blank names dropped, none → `""`; year kept only for integers 1–9999; `cover_i` kept only for safe integers ≥ 1; `key` kept only when it matches `^/works/OL\d+W$`, else `result-{index}`; optional fields **absent**, checked with `not.toHaveProperty`); [AS2] `parseSearchBody(search-refactoring.json)` → `results` with 10 entries, first equal to the Refactoring result; edge case more than 10 valid docs → capped at 10; docs without a title skipped; [AS10] `search-empty.json` and "every doc skipped" → `no-results`; [AS11] non-object body / missing or non-array `docs` → `unreachable`; `searchOpenLibrary` with injected `fetchFn`: one call to `searchUrl(query)`, [AS11] rejection / 500 / non-JSON → `unreachable`, [AS12] no answer within `timeoutMs` → `timeout`, caller abort → `cancelled`; never rejects
- [ ] T012 [P] [US1] Write `src/catalog/useOpenLibrarySearch.test.tsx` (hook does not exist yet) with `vi.useFakeTimers()` and `vi.mock` of `./openLibrarySearch`'s `searchOpenLibrary` (keep real constants), via `renderHook`, per data-model.md › "SearchState" transitions: [AS3] `setQuery("re")` and `setQuery("  ab  ")` never call `searchOpenLibrary`, status `idle`; [AS4] `setQuery` for "r", "re", "ref", "refa", … "refactoring" with < 400 ms between them → exactly one call, after 400 ms from the last, with the trimmed final text; status `searching` once the timer fires, then `results` with the mocked results; `no-results`, `unreachable`, `timeout` outcomes set the same-named status with empty results; a `cancelled` outcome leaves the state unchanged; edge case "Text shortened below 3": pending timer cleared (no call), in-flight signal aborted, results cleared, status `idle`; edge case "Out-of-order answers": the first request resolves after the second → only the second's results shown; edge case "New search clears old state": when the next timer fires, previous results and status are cleared to `searching`; while still typing (before the timer fires) earlier results stay; `dismiss()` → `idle`, no results; unmount clears the timer and aborts the in-flight signal. `SEARCH_MESSAGES.count(1)` = "1 result", `count(10)` = "10 results", and the three message strings equal data-model.md › "Status line text" exactly
- [ ] T013 [P] [US1] Extend `src/features/catalog/BookCover.test.tsx`: with `decorative`, `size="small"` and a `coverId`, the `img` has `alt=""` (query by `container.querySelector("img")` or `getByRole("presentation")`) and the same `-S.jpg?default=false` `src`; `fireEvent.error` → placeholder with `aria-hidden="true"` and no `img`; without `decorative` the existing "Cover of {title}" behaviour is unchanged (research R-09)
- [ ] T014 [P] [US1] Extend `src/features/catalog/IsbnLookup.test.tsx`: [AS9] `IsbnLookupStatus` with status `idle` and `notice="This book has no ISBN on Open Library. Enter the ISBN by hand."` shows that text inside its existing `role="status"` element; with a non-idle status (e.g. `looking-up`, `found`) the lookup text is shown instead of the notice; without `notice` the idle output is unchanged (research R-07)
- [ ] T015 [P] [US1] Write `src/features/catalog/SearchResultList.test.tsx` (component does not exist yet): [AS2] for 3 results, a `list` named "Open Library results" with 3 `listitem`s, each holding one `button` (type `button`) whose accessible name contains the title, the authors and "First published {year}"; a result without author or year omits that line (edge case "Missing result fields"); covers are decorative (no `img` with a non-empty alt inside the buttons); a result without `coverId` shows the `aria-hidden` placeholder; edge case "Cover fails to load": `fireEvent.error` on a result's `img` shows the placeholder; clicking a button calls `onPick` with that result once
- [ ] T016 [P] [US1] Write `src/features/catalog/OpenLibrarySearch.test.tsx` (component does not exist yet) with `vi.mock` of `searchOpenLibrary` and fake timers, scoping queries to the `region`/section "Search Open Library": [AS1] a `button` "Search Open Library" with `aria-expanded="false"`; activating it sets `aria-expanded="true"`, `aria-controls` = the panel id, and focuses `textbox` "Title or author"; activating again closes the panel, cancels a pending search (no call after 400 ms) and reopening shows an empty input and empty status; [AS5] after 400 ms with 10 mocked results the `status` reads "10 results" and with one result "1 result"; [AS10] `no-results` → status "No books found on Open Library"; [AS11] "Couldn't reach Open Library."; [AS12] "Open Library is taking too long to answer."; status empty while idle and searching; [AS13] pressing Enter in the input inside a `<form onSubmit={spy}>` wrapper does not call `spy`; picking a result calls `onPick(result)`, removes the results list, empties the status and keeps the query text in the input
- [ ] T017 [P] [US1] Extend `src/features/catalog/BookFormDialog.test.tsx` with `describe("Search Open Library")`: mock `searchOpenLibrary` (fake timers) and stub `fetch` for the Books API with `refactoring.json` like the existing lookup block; scope "Couldn't reach Open Library." queries to the search section or the ISBN status line (plan risk 4). [AS1] add mode shows **Search Open Library** before Title; edit mode does not; initial focus is still Title; [AS6] pick the Refactoring result → Title "Refactoring", Author "Martin Fowler, Kent Beck", ISBN "9780201485677", exactly one Books API fetch for that ISBN, then Year "1999" while Title and Author remain the picked values (not the edition's title); [AS7] a result with only an ISBN-10 fills that ISBN-10 and looks it up; [AS8] picking never calls `onSave`; Save afterwards calls `onSave(fields, openLibrary)` with the filled fields and the edition's 004 extras; [AS9] a result without ISBN fills Title and Author, sets ISBN to `""`, sends no Books API fetch, shows "This book has no ISBN on Open Library. Enter the ISBN by hand." in the ISBN status line and focuses the ISBN input; editing the ISBN or picking another result clears the notice; [AS13] after a pick with an ISBN, focus is on Title; edge case "Fields already typed": typed Title/Author/ISBN are replaced and Copies keeps its typed value; edge case "Chosen ISBN unknown / lookup fails": Books API answers `not-found.json` (or rejects) → Title, Author and ISBN stay as picked and the existing 003 message shows; edge case pick while a lookup is in flight → the older answer is never applied; edge case "Chosen ISBN already in the catalog": with an existing book of ISBN 9780201485677, Save after the pick shows the existing duplicate-ISBN error and does not call `onSave`
- [ ] T018 [P] [US1] Write `tests/e2e/catalog-open-library-search.spec.ts` using `mockOpenLibraryRoutes` and `mockCovers` in **every** test, plus `expectNoA11yViolations`, `expectNoHorizontalScroll`, `expectNoBrokenImages` and `readStored` from the existing helpers; title each test with the scenarios it covers (plan traceability): [AS1 AS2 AS5 AS6 AS8] open **Add book**, **Search Open Library** → "Title or author" focused; type "refactoring fowler" and wait → `searchCalls() === 1`, its URL has `q=refactoring fowler`, the fixed `fields` and `limit=10`; 10 result buttons in "Open Library results"; status "10 results"; pick **Refactoring** → Title/Author/ISBN filled, one `/api/books?bibkeys=ISBN:9780201485677` call, Year "1999"; `readStored` unchanged before **Save**; after **Save** the book is listed; [AS3 AS4] type "re" and wait > 400 ms → 0 calls; `pressSequentially("refactoring")` with no delay, wait > 400 ms → 1 call for "refactoring"; [AS9] pick the no-ISBN result → Title/Author filled, ISBN empty, the hand-entry notice next to ISBN, `bookCalls() === 0`; [AS10 AS11 AS12] `search-empty.json` → "No books found on Open Library" and `expectNoA11yViolations` (UI contract axe state 2); search handler aborts → "Couldn't reach Open Library." (scoped to the search section); timeout with `page.clock.install({ time: Date.now() })` as in `catalog-lookup.spec.ts`, search handler never answers, `runFor(400)` then `runFor(10_000)` → "Open Library is taking too long to answer."; in each case typed Title/Author stay and the book saves by hand (SC-004); [AS13 AS15] keyboard only: from Title press Shift+Tab to **Search Open Library**, Enter, type, Tab to the first result, Enter → focus on Title, fields filled; with results showing and covers mocked as images run `expectNoA11yViolations` (axe state 1); [AS14] 320 × 640 viewport, `mockCovers(page, "fail")`, results showing (including the long-title doc) → `expectNoHorizontalScroll` and `expectNoBrokenImages`
- [ ] T019 [US1] Run `npm run test:unit` and `npx playwright test tests/e2e/catalog-open-library-search.spec.ts`; confirm every T011–T018 test fails for the expected reason (missing module/component/button/prop), not a typo or an unintercepted request to `openlibrary.org` or `covers.openlibrary.org`

### Implementation for User Story 1

- [ ] T020 [US1] Create `src/catalog/openLibrarySearch.ts` per the module contract (research R-01, R-03, R-04): constants `SEARCH_MIN_LENGTH`, `SEARCH_DEBOUNCE_MS`, `SEARCH_LIMIT` (data-model.md › "SearchQuery"); `SearchResult` with data-model.md `SearchResult.key`, `SearchResult.title`, `SearchResult.author`, `SearchResult.firstPublishYear`, `SearchResult.isbn`, `SearchResult.coverId`; `SearchOutcome` (data-model.md `SearchOutcome.kind`); `searchUrl` via `URLSearchParams` on `OPEN_LIBRARY_ORIGIN`; `pickIsbn` using `normalizeIsbn`, `isValidIsbn13`, `isValidIsbn10`; total `toSearchResult` and `parseSearchBody` narrowing from `unknown` with type guards only (no `any`, no casts; reuse `isPositiveInteger`); `searchOpenLibrary` on `fetchJson` (`ok` → `parseSearchBody`, other kinds passed through); depends on T008, T009; make T011 pass
- [ ] T021 [US1] Create `src/catalog/useOpenLibrarySearch.ts` (research R-05): `SearchStatus`, `SEARCH_MESSAGES`, and the hook owning one timer ref and one `AbortController` ref, implementing every row of data-model.md › "SearchState" transitions for `SearchState.status` and `SearchState.results` (trim + `SEARCH_MIN_LENGTH` gate and `SEARCH_DEBOUNCE_MS` timer from data-model.md › "SearchQuery"; answer applied only if its controller is still current; `cancelled` ignored); `setQuery` and `dismiss` stable (`useCallback`); cleanup on unmount; depends on T020; make T012 pass
- [ ] T022 [P] [US1] Update `src/features/catalog/BookCover.tsx`: optional `decorative?: boolean` prop; when true the `img` gets `alt=""`; placeholder, sizes, lazy loading and error fallback unchanged (research R-09); make T013 pass
- [ ] T023 [P] [US1] Update `src/features/catalog/IsbnLookup.tsx`: `IsbnLookupStatus` gains `notice?: string | undefined`, rendered in the existing always-mounted `role="status"` paragraph only when the lookup status is `idle` (research R-07); make T014 pass
- [ ] T024 [US1] Create `src/features/catalog/SearchResultList.tsx` (UI contract › "Panel", research R-08, R-10): `<ul aria-label="Open Library results">` of `<li><button type="button">` with `BookCover size="small" decorative` (`coverId` from data-model.md `SearchResult.coverId`), then a `min-w-0 flex-1 break-words` text column with the title, the author line only when `SearchResult.author` is non-empty, and "First published {year}" only when `SearchResult.firstPublishYear` is present (data-model.md); `w-full flex gap-3 text-left` buttons with the shared `focus-visible` outline; React `key` = `SearchResult.key`; Tailwind utilities only; depends on T020, T022; make T015 pass
- [ ] T025 [US1] Create `src/features/catalog/OpenLibrarySearch.tsx` (UI contract › "Disclosure button" and "Panel", research R-08): disclosure button with `aria-expanded`/`aria-controls` (`useId`); open panel = `<section aria-label="Search Open Library">` with labelled `input type="text" enterKeyHint="search" autoComplete="off"` focused on open (effect after mount), `onKeyDown` preventing Enter, `onChange` → `setQuery`; always-mounted `<p role="status">` with the text from `SEARCH_MESSAGES` for the current status (empty for `idle`/`searching`); `SearchResultList` only when status is `results`; on pick call `onPick(result)` **before** `dismiss()` so the form can move focus before the list unmounts; closing the panel unmounts the section that owns `useOpenLibrarySearch` (put the hook in an inner panel component) so timer, request, results and query reset; depends on T021, T024; make T016 pass
- [ ] T026 [US1] Update `src/features/catalog/BookFormDialog.tsx` (research R-06, R-07, data-model.md › "Add-form state"): in add mode render `<OpenLibrarySearch onPick={applyPick} />` as the first item in the form, above Title (edit mode unchanged; `initialFocusRef` stays on Title); add state for data-model.md Add-form state `isbnNotice`; `applyPick(result)`: `lookup.cancel()`, clear data-model.md Add-form state `lookedUp`, set data-model.md Add-form state `values.title`, `values.author` and `values.isbn` (`result.isbn ?? ""`) without touching `values.copies` or `values.year`, re-validate those three fields if the form was already submitted (same pattern as `applyLookup`); with an ISBN: clear `isbnNotice`, focus Title, `lookup.start(result.isbn, applyEdition)` where `applyEdition(details, openLibrary)` sets only `values.year` and `lookedUp`; without an ISBN: set `isbnNotice` to "This book has no ISBN on Open Library. Enter the ISBN by hand." and focus the ISBN input; clear `isbnNotice` in the existing `change("isbn")` branch and when a lookup starts; pass `notice={isbnNotice}` to `IsbnLookupStatus`; Save path unchanged (`validateBookInput`, duplicate-ISBN rule, no save on pick); depends on T023, T025; make T017 pass
- [ ] T027 [US1] Run `npm run test:unit` and `npm run test:e2e`; make every T011–T018 test pass (green) and confirm all pre-existing unit tests and e2e specs (`catalog-*.spec.ts`, `home.spec.ts`) pass unchanged (SC-006); in particular check the tab-order and focus assertions in `tests/e2e/catalog-add.spec.ts` and `tests/e2e/catalog-lookup.spec.ts` against the new first focusable control (plan "Existing tests that change": initial focus stays on Title; only a Shift+Tab from Title would differ); refactor while green

**Checkpoint**: User Story 1 is fully functional and independently testable (Independent Test above).

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Gate and traceability. The live check against the real Open Library service (quickstart §3) is a note for the PR reviewer, not a task, because the automated implement step cannot reach the network.

- [ ] T028 Run the full quality gate from quickstart §1 (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`); every command exits 0 (FR-014), and `package.json` and `package-lock.json` are unchanged (no new dependency)
- [ ] T029 [P] Replace the "Unit / component" and "E2E" cells of the acceptance-scenario traceability table and the edge-case paragraph in `specs/005-open-library-title-search/plan.md` with the final test names from T005–T018, so every scenario AS1–AS15 points to at least one named test (FR-013, constitution Principle II)

**Note for the PR reviewer** (not a task): before merging, run the manual check in `specs/005-open-library-title-search/quickstart.md` §3 against the real service with `npm run dev`, and confirm `search.json` still answers CORS requests with the requested fields (plan risk 1).

---

## Traceability (acceptance scenario → test task)

| Scenario | Unit / component | E2E (T018) |
|----------|------------------|------------|
| AS1 | T016, T017 | ✓ |
| AS2 | T011, T015 | ✓ (one call, URL, 10 buttons) |
| AS3 | T012 | ✓ |
| AS4 | T012 | ✓ |
| AS5 | T012 (`count`), T016 | ✓ |
| AS6 | T011, T017 | ✓ (one `/api/books` call) |
| AS7 | T011, T017 | — |
| AS8 | T017 | ✓ (`readStored` before Save) |
| AS9 | T014, T017 | ✓ |
| AS10 | T011, T016 | ✓ + axe state 2 |
| AS11 | T006, T011, T016 | ✓ |
| AS12 | T006, T011, T016 | ✓ (`page.clock`) |
| AS13 | T016, T017 | ✓ (keyboard only) |
| AS14 | — | ✓ (320 px, failing covers) |
| AS15 | — | ✓ (axe states 1 and 2) |
| Edge cases | T011 (> 10 docs, missing fields, several authors, no title), T012 (shortened below 3, out-of-order, new search clears), T013/T015 (cover fails), T017 (fields already typed, lookup not found/fails, pick during lookup, duplicate ISBN) | ✓ (long titles at 320 px) |

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; T001–T004 are independent.
- **Foundational (Phase 2)**: T005, T006 → T007 (red) → T008, T009 → T010 (green). Blocks T020 and therefore every implementation task in US1. US1 test tasks T011–T018 may be written in parallel with Phase 2 since they only add new test files or blocks.
- **User Story 1 (Phase 3)**: Depends on T001–T004 (fixtures and router used by tests) and T010.
- **Polish (Phase 4)**: Depends on T027.

### Within User Story 1

- Tests T011–T018 before T019 (confirm red) before any implementation task.
- T020 (`openLibrarySearch.ts`) → T021 (`useOpenLibrarySearch.ts`) → T025 (`OpenLibrarySearch.tsx`).
- T020 + T022 (`BookCover`) → T024 (`SearchResultList`) → T025.
- T023 (`IsbnLookup`) + T025 → T026 (`BookFormDialog`).
- T027 after T026.

### Story completion order

Single story: Setup → Foundational → US1 → Polish. No inter-story dependencies; builds on merged features 003 (ISBN lookup) and 004 (`BookCover`, extras).

### Parallel Opportunities

- Setup: T001, T002, T003, T004 in parallel (different files).
- Foundational: T005 ∥ T006; then T008 ∥ T009.
- Tests: T011–T018 in parallel (each a different file).
- Implementation: T022 and T023 in parallel with the T020 → T021 chain.
- Polish: T029 (edits `plan.md`) while T028's gate commands run.

---

## Parallel Example: User Story 1

```bash
# Write all failing tests together (different files):
Task: "T011 openLibrarySearch.test.ts — searchUrl, pickIsbn, toSearchResult, parseSearchBody, searchOpenLibrary"
Task: "T012 useOpenLibrarySearch.test.tsx — debounce, min length, latest wins, dismiss, messages"
Task: "T013 BookCover.test.tsx — decorative alt"
Task: "T014 IsbnLookup.test.tsx — notice while idle"
Task: "T015 SearchResultList.test.tsx — result buttons, cover fallback"
Task: "T016 OpenLibrarySearch.test.tsx — disclosure, focus, status texts, Enter"
Task: "T017 BookFormDialog.test.tsx — applyPick, applyEdition, notice, no save"
Task: "T018 tests/e2e/catalog-open-library-search.spec.ts — AS1–AS15"

# Then, during implementation:
Task: "T020 → T021 (openLibrarySearch → useOpenLibrarySearch)"
Task: "T022 BookCover.tsx"   # parallel
Task: "T023 IsbnLookup.tsx"  # parallel
```

---

## Implementation Strategy

### MVP (User Story 1 only)

1. Phase 1 Setup (T001–T004): fixtures and e2e router.
2. Phase 2 Foundational (T005–T010): exported ISBN validators and `fetchJson`, red → green with the 003 tests untouched.
3. Phase 3 tests (T011–T019): write and see red.
4. Phase 3 implementation (T020–T027): parser → hook → cover/status props → result list → search panel → form; see green.
5. **Stop and validate**: run the Independent Test above and the full gate (T028).
6. Phase 4 (T029) and open the single pull request for story #18; the PR reviewer runs the live check in quickstart §3 before merging.

### Incremental Delivery

The feature has one story, so the MVP is the whole feature. Inside it, each implementation task turns one test file green (T008 → T005, T009 → T006, T020 → T011, T021 → T012, T022 → T013, T023 → T014, T024 → T015, T025 → T016, T026 → T017, T027 → T018), which gives natural commit points.

---

## Notes

- [P] tasks = different files, no dependency on an unfinished task.
- Never call Open Library or load real covers from automated tests: Vitest uses an injected `fetchFn`, a mocked `searchOpenLibrary` or the existing `fetch` stub; Playwright uses `mockOpenLibraryRoutes` and `mockCovers` in every test of the new spec.
- Search answers are rendered as React text only; only a cover id that passed `isPositiveInteger` reaches `src`, and nothing from the search reaches `href` (plan "Security note").
- "Couldn't reach Open Library." can appear in two live regions (search status and ISBN status); scope test queries accordingly (plan risk 4).
- Commit after each green step; do not edit an existing `lookupIsbn` test to make the `fetchJson` refactor pass.
