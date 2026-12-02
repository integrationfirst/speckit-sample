---

description: "Task list for Look Up a Book by ISBN on Open Library"
---

# Tasks: Look Up a Book by ISBN on Open Library

**Input**: Design documents from `specs/003-isbn-open-library-lookup/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: REQUIRED. FR-015 requires every acceptance scenario to have an automated test that never contacts the real Open Library service, and constitution Principle II (Test-First, non-negotiable) requires tests to be written and **seen to fail** before the implementation. In the story phase, every "Tests" task comes before the "Implementation" tasks; run each new test and confirm it fails (red) before starting the implementation task that makes it pass (green).

**Organization**: One user story (US1, P1), delivered as one pull request (constitution, Development Workflow). Setup tasks ship in the same pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: User story the task belongs to (US1)
- Exact copy, roles, accessible names, focus targets and layout come from [contracts/lookup-ui.md](./contracts/lookup-ui.md) (the "UI contract"); signatures and guarantees from [contracts/lookup-modules.md](./contracts/lookup-modules.md) (the "module contract"); field rules and state transitions from [data-model.md](./data-model.md); decisions R-xx from [research.md](./research.md).

## Path Conventions

Single project at the repository root: logic in `src/catalog/`, UI in `src/features/catalog/`, unit and component tests colocated as `*.test.ts(x)`, end-to-end tests in `tests/e2e/`, recorded Open Library answers in `tests/fixtures/open-library/` (plan.md "Project Structure").

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Network guard, recorded answers and e2e routing helper that every lookup test uses (research R-10).

- [X] T001 [P] Extend `src/test/setup.ts`: in a `beforeEach`, set `globalThis.fetch` to a function that returns `Promise.reject(new Error("Unexpected network call"))` (research R-10), and in the existing `afterEach` call `vi.restoreAllMocks()` and `vi.useRealTimers()` so per-test `vi.spyOn(globalThis, "fetch")` stubs and fake timers never leak; run `npm run test:unit` and confirm every existing test still passes
- [X] T002 [P] Create the recorded fixtures in `tests/fixtures/open-library/`, each shaped as the response described in data-model.md › "Open Library response" (object keyed `"ISBN:{isbn}"`, entries with `title`, `authors[]` of `{ name, url }`, `publish_date`): `clean-code.json` (key `ISBN:9780132350884`, title "Clean Code", one author "Robert C. Martin", `publish_date` "2008"; keep realistic extra fields such as `url`, `publishers`, `number_of_pages`), `not-found.json` (`{}`), `many-authors.json` (a valid ISBN-13 key, three authors in a fixed order, a very long title of ≥ 200 characters for the 320 px check), `sparse.json` (a valid ISBN-10 ending in `X` as key, title only — no `authors`, no `publish_date`), `text-date.json` (a valid ISBN-13 key, title, one author, `publish_date` "July 2008"); every key must be a check-digit-valid ISBN so the form's validity check lets the lookup through
- [X] T003 [P] Create `tests/e2e/helpers/openLibrary.ts` exporting `mockOpenLibrary(page, handler?)`: calls `page.route("https://openlibrary.org/**", …)`, increments and exposes a call counter (`{ calls: () => number }`), passes each `Route` to `handler` when given and otherwise **aborts** the request (research R-10); plus `fulfillJson(route, body, status = 200)` and `fixture(name)` that reads `tests/fixtures/open-library/{name}.json`
- [X] T004 Confirm the fixtures can be imported from Vitest tests (`import cleanCode from "../../tests/fixtures/open-library/clean-code.json"`) under `npm run typecheck`; if `tsc` rejects JSON imports, add `"resolveJsonModule": true` to `compilerOptions` in `tsconfig.json` (no other config change)

**Checkpoint**: `npm run typecheck`, `npm run lint` and `npm run test:unit` pass; a component test that calls `fetch` without stubbing it now fails with "Unexpected network call".

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: None. The catalog types, ISBN rules (`isValidIsbn`, `normalizeIsbn` in `src/catalog/isbn.ts`), validation messages (`MESSAGES.isbnInvalid` in `src/catalog/validation.ts`) and e2e helpers from feature 002 already exist and are reused unchanged (module contract, "Changed existing modules"). All new work belongs to the single user story.

---

## Phase 3: User Story 1 - Look up a book by ISBN on Open Library (Priority: P1) 🎯 MVP

**Goal**: In the **Add book** dialog, a **Look up on Open Library** button beside the ISBN field fills Title, Author and Year from Open Library for a valid ISBN, leaves ISBN and Copies untouched, saves nothing, and shows/announces "Looking up…", the success text or the not-found / unreachable message (with **Try again**) inside the dialog.

**Independent Test**: Open the add form, type `9780132350884`, choose **Look up on Open Library** with Open Library replaced by `clean-code.json`; Title "Clean Code", Author "Robert C. Martin", Year 2008 are filled, ISBN and Copies unchanged, "Details filled in from Open Library" announced, catalog unchanged until **Save**. Repeat with an invalid ISBN (no request), `not-found.json`, an aborted request and a never-answering request + 10 s clock; each shows its own message and the form can still be saved by hand.

### Tests for User Story 1 (write first, confirm they FAIL) ⚠️

- [X] T005 [P] [US1] Write `src/catalog/openLibrary.test.ts` against the module contract (`openLibrary.ts` does not exist yet), using an injected `fetchFn = vi.fn()` and the fixtures from T002: `lookupUrl` builds `https://openlibrary.org/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data` (research R-01); `firstYear` returns the first 4-digit year per data-model.md `LookupDetails.year` ("2008", "July 2008" → "2008" [AS11], "c1999, 2001" → "1999", "12345" → "", "" → ""); `toLookupDetails` per data-model.md `LookupDetails.title` (trimmed, missing → ""), `LookupDetails.author` (names in order joined ", ", empty/non-string names skipped, missing → "") and `LookupDetails.year`, returning `null` for non-object entries; `lookupIsbn` resolves each data-model.md `LookupOutcome.kind`: `found` for `clean-code.json` [AS1], `many-authors.json` joined in order [AS9], `sparse.json` with empty author/year [AS10], `text-date.json` year "2008" [AS11]; `not-found` for `{}` [AS5]; `unreachable` for a rejected `fetchFn` [AS6], a `500` response, a non-JSON body, a JSON array/`null` body, and a key whose value is not an object (edge case "Unexpected answer"); `unreachable` when `fetchFn` never settles and `vi.advanceTimersByTime(10_000)` runs under `vi.useFakeTimers()` [AS7]; `cancelled` when the caller's `AbortController` aborts. Also assert: exactly one `fetchFn` call with `{ signal, headers: { Accept: "application/json" } }`; `"978-0-13-235088-4"` and `"0 13 235088 2"`-style input produce a URL without hyphens/spaces; a lowercase `x` ISBN-10 is sent as `X` (edge cases "ISBN formatting", "ISBN-10"); no pending timer remains after resolution (`vi.getTimerCount() === 0`)
- [X] T006 [P] [US1] Write `src/catalog/useIsbnLookup.test.tsx` with `renderHook` and `vi.spyOn(globalThis, "fetch")` (`useIsbnLookup.ts` does not exist yet), asserting the transitions in data-model.md › `LookupStatus`: `idle` → `start()` → `loading` → `filled` with `onFound` called once with the `LookupDetails` from `clean-code.json`; → `not-found`; → `unreachable`; `start()` while `loading` makes no second `fetch` call (edge case "Repeated presses"); `start()` from `filled`/`not-found`/`unreachable` returns to `loading` (edge case "Previous message"); a second `start()` after `unreachable` that succeeds ends in `filled` [AS8]; `cancel()` while loading aborts the request (the `signal` passed to `fetch` is aborted), returns to `idle` and `onFound` is never called even if the stubbed response resolves afterwards [FR-013]; `cancel()` after a result returns to `idle`; unmount while loading aborts the request; `LOOKUP_MESSAGES` equals the four strings in the module contract
- [X] T007 [P] [US1] Write `src/features/catalog/IsbnLookup.test.tsx` (`IsbnLookup.tsx` does not exist yet) for the two presentational exports defined in T014, querying by role/name/text only: `IsbnLookupButton` renders `button` "Look up on Open Library" with `type="button"`, calls `onLookup` on click and on Enter/Space via `userEvent.keyboard`, and when `loading` has `aria-disabled="true"`, no `disabled` attribute, stays focused after click, and does not call `onLookup` [AS13, R-08]; `IsbnLookupStatus` always renders one `status` region whose text is "" / "Looking up…" / "Details filled in from Open Library" / the not-found message / "Couldn't reach Open Library." for each `LookupStatus` (data-model.md table); `button` "Try again" exists only for `unreachable`, is outside the `status` region, has `type="button"`, and calls `onRetry` when activated with the keyboard [AS6, AS13]
- [X] T008 [P] [US1] Add a `describe("ISBN lookup")` block to `src/features/catalog/BookFormDialog.test.tsx` (stub `globalThis.fetch` per test with `vi.spyOn` returning `new Response(JSON.stringify(fixture))`), covering in add mode: [AS1] ISBN `9780132350884` → Title "Clean Code", Author "Robert C. Martin", Year "2008", ISBN and Copies unchanged, status "Details filled in from Open Library", `onSave`/catalog callback not called; [AS3] pre-typed title/author/year are replaced while typed ISBN and copies are kept; [AS4] empty and invalid (`12345`) ISBN → `fetch` not called, ISBN field shows "Enter a valid ISBN-10 or ISBN-13.", focus on the ISBN input, status empty; [AS5] not-found message shown, all fields keep typed values, then filling title/author by hand and Save succeeds; [AS6/FR-010] rejected fetch → "Couldn't reach Open Library." + Try again, fields unchanged, Save by hand succeeds; [AS8] Try again with fetch now answering `clean-code.json` fills fields, removes the error and Try again, and focus moves to the lookup button; [AS10] `sparse.json` fills title and clears previously typed author/year; [AS12] lookup of an ISBN already in the catalog fills fields, then Save shows the existing duplicate-ISBN message and `onSave` is not called; edge cases: hyphenated ISBN `978-0-13-235088-4` is requested without hyphens and the field still shows `978-0-13-235088-4`; editing the ISBN while loading leaves fields unchanged after the deferred response resolves and clears the status; editing the ISBN after a result clears the status; closing the dialog (Cancel) while loading aborts the request and applies nothing; a lookup whose `publish_date` is next year fills Year and Save shows the existing year-rule message; after a failed Save, a successful lookup clears the "title"/"author" required errors (R-06 live re-validation); the Edit dialog has no "Look up on Open Library" button
- [X] T009 [P] [US1] Add an [AS2] test to `src/features/catalog/CatalogPage.test.tsx`: stub `fetch` with `clean-code.json`, open **Add book**, type ISBN `9780132350884`, choose **Look up on Open Library**, wait for "Details filled in from Open Library", set Copies to `3`, choose **Save**; the list shows "Clean Code" by "Robert C. Martin" (2008) exactly as a hand-typed add would (same row text and storage shape as the existing hand-typed add test); also assert the list does not contain "Clean Code" before Save
- [X] T010 [P] [US1] Write `tests/e2e/catalog-lookup.spec.ts` using `mockOpenLibrary` (T003) in every test and the existing helpers in `tests/e2e/helpers/catalog.ts`: [AS1] type `978-0-13-235088-4`, route answers `clean-code.json` → fields filled, ISBN still hyphenated, Copies unchanged, status text visible, `calls() === 1`, then Cancel → list has no "Clean Code"; `expectNoA11yViolations` in this state (axe state 1) [AS14]; [AS2] lookup then Save → book in the list; [AS4] `12345` → ISBN error, `calls() === 0`; [AS5] `not-found.json` → message, `expectNoA11yViolations` (axe state 3) [AS14], fill by hand and Save → book added; [AS6] route aborts → "Couldn't reach Open Library." + Try again, `expectNoA11yViolations` (axe state 2) [AS14], Save by hand works; [AS7] `page.clock.install({ time: Date.now() })` before `goto`, route never fulfils, `page.clock.runFor(10_000)` → same error + Try again (plan risk note: clock only in this test); [AS8] first route aborts, second fulfils `clean-code.json`, Try again → fields filled, error gone; [AS13] keyboard only: Tab from ISBN to the lookup button, Enter, assert "Looking up…" then the result in the `status` region, focus still on the lookup button, Tab continues to Title; 320 px viewport with `many-authors.json` → long title and three authors filled, `expectNoHorizontalScroll` (edge case "Very long title")
- [X] T011 [US1] Run `npm run test:unit` and `npx playwright test tests/e2e/catalog-lookup.spec.ts`; confirm every test from T005–T010 fails (missing modules or missing button), and that the failures are for the expected reason, not a typo or an unexpected real network call

### Implementation for User Story 1

- [X] T012 [US1] Implement `src/catalog/openLibrary.ts` per the module contract (`OPEN_LIBRARY_ORIGIN`, `LOOKUP_TIMEOUT_MS`, `LookupDetails`, `LookupOutcome`, `lookupUrl`, `firstYear`, `toLookupDetails`, `lookupIsbn`): parse the body from `unknown` with type guards only (no `any`, no casts of the record) reading the fields in data-model.md › "Open Library response"; build data-model.md `LookupDetails.title`, `LookupDetails.author` and `LookupDetails.year` (research R-02); classify into data-model.md `LookupOutcome.kind` exactly as research R-04; use one internal `AbortController` aborted by a `setTimeout(timeoutMs)` and by the caller's `signal`, distinguishing timeout (`unreachable`) from caller abort (`cancelled`), clearing the timer in `finally` (research R-03); normalise the ISBN with `normalizeIsbn` from `src/catalog/isbn.ts`; make T005 pass
- [X] T013 [US1] Implement `src/catalog/useIsbnLookup.ts` per the module contract: `LOOKUP_MESSAGES`, `LookupStatus` and `useIsbnLookup()` returning `{ status, start, cancel }`; keep the current `AbortController` in a ref, ignore `start()` while `loading`, apply the data-model.md › `LookupStatus` transitions, never change `status` or call `onFound` for a `cancelled` outcome or for an attempt superseded by `cancel()`, and abort on unmount in an effect cleanup (research R-05); make T006 pass
- [X] T014 [US1] Implement `src/features/catalog/IsbnLookup.tsx` exporting `IsbnLookupButton({ loading, onLookup, ref })` (`<button type="button">` "Look up on Open Library", `buttonStyles.secondary`, `shrink-0`, `aria-disabled="true"` and early return while `loading`, never `disabled` — research R-08) and `IsbnLookupStatus({ status, onRetry })` (an always-mounted `<p role="status" className="text-sm break-words …">` with the `LOOKUP_MESSAGES` text for `status`, followed — outside the `<p>` — by a `<button type="button">` "Try again" with `buttonStyles.secondary` only when `status === "unreachable"` — research R-07); Tailwind utilities only; make T007 pass
- [X] T015 [P] [US1] Add an optional `action?: ReactNode` prop to `src/features/catalog/TextField.tsx`: when present, wrap the input and `action` in a `flex flex-wrap gap-2` row with the input `min-w-0 flex-1 basis-48` (research R-09); when absent, render exactly as today (no DOM change for existing fields); keep the label and `aria-describedby` error wiring unchanged
- [X] T016 [US1] Wire the lookup into `src/features/catalog/BookFormDialog.tsx`, **add mode only** (module contract, UI contract): call `useIsbnLookup()`; pass `IsbnLookupButton` as the ISBN `TextField`'s `action` and render `IsbnLookupStatus` directly after the ISBN field; a shared `lookup()` handler used by both the button and Try again reads the **current** `values.isbn`, and if `!isValidIsbn(values.isbn.trim())` sets `errors.isbn = MESSAGES.isbnInvalid`, requests focus on the ISBN input and calls `cancel()` without starting a request (research R-06), otherwise calls `start(values.isbn, onFound)`; `onFound` replaces only `title`, `author` and `year` from the `LookupDetails` (data-model.md `LookupDetails.title`, `LookupDetails.author`, `LookupDetails.year` → `values.title`/`author`/`year`; `values.isbn` and `values.copies` untouched, FR-005/FR-006) and, if `submitted`, re-validates those three fields with `validateField`; ISBN `onChange` calls `cancel()` (FR-013); after a Try again that ends in `filled`, focus the lookup button via its ref (research R-07); Save path unchanged (FR-007); the Edit dialog renders no lookup UI; make T008 and T009 pass
- [X] T017 [US1] Run `npm run test:unit` and `npm run test:e2e`; make every T005–T010 test pass (green) and confirm all pre-existing specs (`catalog-*.spec.ts`, `home.spec.ts`) and unit tests still pass unchanged (SC-006); refactor while green

**Checkpoint**: User Story 1 is fully functional and independently testable; all 14 acceptance scenarios and the 8 edge cases are covered by the tests in the traceability table below.

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Gate and traceability. The manual check against the real Open Library is not a task, because the automated implement step cannot reach the network; it is a note for the PR reviewer in [quickstart.md](./quickstart.md) §3.

- [X] T018 Run the full quality gate from quickstart §2 (`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:e2e`, `npm run build`); every command exits 0, `package.json` and `package-lock.json` are unchanged (research R-11)
- [X] T019 Replace the "Unit / component" and "E2E" cells of the traceability table in `specs/003-isbn-open-library-lookup/plan.md` with the final test names from T005–T010, so every scenario AS1–AS14 points to at least one named test (FR-015, constitution Principle II)

---

## Traceability (acceptance scenario → test task)

| Scenario | Unit / component | E2E (T010) |
|----------|------------------|------------|
| AS1 | T005, T008 | ✓ + axe state 1 |
| AS2 | T009 | ✓ |
| AS3 | T008 | — |
| AS4 | T008 | ✓ (`calls() === 0`) |
| AS5 | T005, T008 | ✓ + axe state 3 |
| AS6 | T005, T007, T008 | ✓ + axe state 2 |
| AS7 | T005 (fake timers) | ✓ (`page.clock`) |
| AS8 | T006, T008 | ✓ |
| AS9 | T005 | — |
| AS10 | T005, T008 | — |
| AS11 | T005 | — |
| AS12 | T008 | — |
| AS13 | T007 | ✓ (keyboard only) |
| AS14 | — | ✓ (3 axe states) |
| Edge cases | T005 (ISBN formatting, ISBN-10, unexpected answer), T006 (repeated presses, previous message, cancel), T008 (ISBN changed / form closed mid-lookup, future year, hyphenated field kept) | ✓ (320 px long values) |

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies. T004 depends on T002.
- **Foundational (Phase 2)**: Empty; nothing blocks the story beyond Setup.
- **User Story 1 (Phase 3)**: Depends on Setup (T001 guards `fetch`; T002 fixtures; T003 e2e helper).
- **Polish (Phase 4)**: Depends on T017.

### Within User Story 1

- Tests T005–T010 before T011 (confirm red) before any implementation task.
- T012 (`openLibrary.ts`) → T013 (`useIsbnLookup.ts`) → T014 (`IsbnLookup.tsx` imports `LOOKUP_MESSAGES`/`LookupStatus`).
- T015 (`TextField.tsx`) is independent of T012–T014.
- T016 (`BookFormDialog.tsx`) needs T013, T014 and T015.
- T017 after T016.

### Story completion order

Single story: Setup → US1 → Polish. No inter-story dependencies (spec Assumptions).

### Parallel Opportunities

- Setup: T001, T002, T003 in parallel (different files).
- Tests: T005–T010 in parallel (each writes a different file).
- Implementation: T015 in parallel with T012 → T013 → T014 (T014 is not [P]: it imports `LOOKUP_MESSAGES`/`LookupStatus` from T013).
- Polish: T019 (edits `plan.md`) can run while T018's gate commands run.

---

## Parallel Example: User Story 1

```bash
# Write all failing tests together (different files):
Task: "T005 openLibrary.test.ts — URL, firstYear, toLookupDetails, lookupIsbn outcomes"
Task: "T006 useIsbnLookup.test.tsx — status transitions, abort on cancel/unmount"
Task: "T007 IsbnLookup.test.tsx — button aria-disabled, status region, Try again"
Task: "T008 BookFormDialog.test.tsx — add-mode lookup wiring, AS1/3/4/5/6/8/10/12 + edge cases"
Task: "T009 CatalogPage.test.tsx — AS2 save after lookup"
Task: "T010 tests/e2e/catalog-lookup.spec.ts — AS1, 2, 4–8, 13, 14, 320 px"

# Then, during implementation:
Task: "T012 → T013 → T014 (openLibrary → useIsbnLookup → IsbnLookup)"
Task: "T015 TextField action prop"   # in parallel with the chain above
```

---

## Implementation Strategy

### MVP (User Story 1 only)

1. Phase 1 Setup (T001–T004): network guard, fixtures, e2e helper.
2. Phase 3 tests (T005–T011): write and see red.
3. Phase 3 implementation (T012–T017): pure module → hook → presentation → layout → form wiring; see green.
4. **Stop and validate**: run the Independent Test above and the full gate (T018).
5. Phase 4 (T019) and open the single pull request for story #16; the PR reviewer runs the manual live check in quickstart §3 before merging.

### Incremental Delivery

The feature has one story, so the MVP is the whole feature. Inside it, each implementation task turns one test file green (T012 → T005, T013 → T006, T014 → T007, T016 → T008/T009, T017 → T010), which gives natural commit points.

---

## Notes

- [P] tasks = different files, no dependency on an unfinished task.
- Never call the real Open Library from automated tests: Vitest relies on the T001 guard plus per-test stubs; Playwright relies on `mockOpenLibrary`'s abort-by-default route.
- Use `page.clock` only in the AS7 timeout test; it also fakes `Date`, which the year rule reads (plan risk note).
- Commit after each green step; do not weaken an existing test to make a new one pass.

---

## Phase 5: Convergence

- [X] T020 [US1] Keep focus in the form when Try again is used: first add failing tests (a `BookFormDialog.test.tsx` case, plus an e2e case in `tests/e2e/catalog-lookup.spec.ts`) that press Try again with the keyboard and assert focus is on the "Look up on Open Library" button while "Looking up…" shows and after the retry ends in "Couldn't reach Open Library." or not-found. Then, in `src/features/catalog/BookFormDialog.tsx`, move focus to the lookup button via `lookupButtonRef` when a retry starts, not only when it ends in `filled`, because the Try again button unmounts as soon as status leaves `unreachable` and focus falls to `<body>`. Per FR-012, US1/AS13 (partial)
