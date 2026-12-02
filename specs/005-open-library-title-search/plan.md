# Implementation Plan: Find a Book on Open Library by Title or Author

**Branch**: `005-open-library-title-search` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-open-library-title-search/spec.md` (GitHub story #18, epic #15)

## Summary

Add a **Search Open Library** disclosure to the add-book form. Its "Title or author" input feeds a
new hook, `useOpenLibrarySearch`, which waits 400 ms after the last keystroke, needs ≥ 3 trimmed
characters, aborts any older request and sends one
`search.json?q=…&fields=key,title,author_name,first_publish_year,isbn,cover_i&limit=10` request.
A total parser narrows each document to a `SearchResult` (title, joined authors, first published
year, first valid ISBN-13 else ISBN-10, cover id), and up to 10 results are listed as buttons with a
decorative 004 `BookCover`; a polite status line announces "N results" or one of three distinct
failure messages (no results / unreachable / timeout). Choosing a result fills Title, Author and
ISBN, then runs the unchanged 003 ISBN lookup, from which only the year and 004 extras are applied.
A result without an ISBN fills Title and Author, clears the ISBN and shows a hand-entry notice in
the existing ISBN status line. Nothing is saved until **Save**. The 003 timeout/abort code is
extracted into a shared `fetchJson` so the search can tell a timeout apart without changing the
lookup. No storage change, no new dependency; tests intercept both Open Library hosts.

## Technical Context

**Language/Version**: TypeScript 6.x (strict, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), Node.js `>=22.12`

**Primary Dependencies**: Runtime `react`, `react-dom` 19.x only (unchanged). Build: Vite 8, Tailwind CSS v4. External: Open Library Search API (new, `search.json`), Books API (existing, via the 003 lookup), Covers API (existing, `<img>` only)

**Storage**: None new. Results live in component state only; the saved `Book` and the version 2 `localStorage` envelope are unchanged

**Testing**: Vitest 5 + jsdom + RTL + jest-dom with fake timers and injected `fetchFn`; Playwright (Chromium) + `@axe-core/playwright` with `page.route` for `openlibrary.org` and `covers.openlibrary.org`, `page.clock` for the timeout

**Target Platform**: Evergreen desktop and mobile browsers; static build; browser calls Open Library directly (CORS)

**Project Type**: Single-page web app (frontend only, single project at repository root)

**Performance Goals**: At most one search request per typing pause; results within a few seconds of the pause on a normal connection (SC-003); response trimmed to 6 fields × 10 documents; covers lazy-loaded in fixed boxes

**Constraints**: 400 ms debounce, ≥ 3 trimmed characters, 10 s timeout (shared `LOOKUP_TIMEOUT_MS`), no retry, no cache; no real network in tests; no new dependency; WCAG 2.1 AA; keyboard-only; no horizontal scroll from 320 px; Tailwind utilities only; existing behaviour unchanged (SC-006)

**Scale/Scope**: 1 story / 15 acceptance scenarios + 11 edge cases; 2 new catalog modules, 2 new components, 4 changed source modules (`isbn.ts`, `openLibrary.ts`, `BookCover.tsx`, `IsbnLookup.tsx`) + `BookFormDialog.tsx`; 3 new fixtures; 1 new e2e spec

All Technical Context items are resolved; see [research.md](./research.md) (R-01…R-12).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc` clean | PASS: answer parsed from `unknown` (`parseSearchBody`, `toSearchResult`, `pickIsbn`); optional result fields absent, never `undefined` | PASS |
| II. Test-First | Tests first, seen failing; RTL by role/label/text; Playwright e2e + a11y; every scenario → ≥ 1 test | PASS: traceability table below maps all 15 scenarios; `tasks.md` must order each test before its code; the `fetchJson` refactor is guarded by the existing lookup tests staying green | PASS |
| III. Tooling Contract | Five scripts unchanged, non-interactive | PASS: no script changes | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, AA, Tailwind only, 320 px, axe per page | PASS: disclosure button with `aria-expanded`, labelled input, `role="status"` line, `ul` of real buttons, decorative covers (R-08, R-09), wrapping layout (R-10), 2 axe states ([UI contract](./contracts/search-ui.md)) | PASS |
| V. Simplicity | Small components, justified deps, local state, YAGNI | PASS: search state local to `OpenLibrarySearch`; panel and result list are separate small components; no debounce library, no cache, no retry, no paging; one shared fetch helper instead of a copy | PASS |
| Stack & Constraints | npm + lock file, no secrets, config via env | PASS: public keyless endpoint; lock file unchanged | PASS |
| Workflow | One PR per story | PASS: single story → single PR, stacked on 004 | PASS |

**Runtime dependency justification (Principle V)**: none added.

**Security note**: search answers are rendered as React text only (escaped); no value from the
search reaches `href`. The only value that reaches `src` is a cover id that passed
`isPositiveInteger`, formatted by the existing `coverUrl`. The query is encoded with
`URLSearchParams`. The chosen ISBN has passed its checksum before it reaches the form or the lookup.

### Acceptance-scenario traceability (FR-013)

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/catalog-open-library-search.spec.ts`).
Final test names after implementation (T029). `BookFormDialog.test.tsx` names below sit in its
`describe("Search Open Library")` block.

| Scenario | Unit / component | E2E |
|----------|------------------|-----|
| AS1 option shows a labelled, focused field | `OpenLibrarySearch.test.tsx › AS1 the Search Open Library button opens a "Title or author" field with focus and aria-expanded`, `closing the panel cancels a pending search and reopening starts empty`; `BookFormDialog.test.tsx › AS1 the add form offers Search Open Library; the edit form does not`, `AS1 the edit form has no Search Open Library` | `AS1 AS2 AS5 AS6 AS8 searches, lists results, picks one and saves only on Save` |
| AS2 one search, ≤ 10 results with cover/placeholder, title, authors, year | `openLibrarySearch.test.ts › AS2 searchUrl encodes the trimmed text with the fixed fields and limit`, `AS2 parses search-refactoring.json into 10 results`, `AS2 sends one request to searchUrl(query) and parses the answer`; `SearchResultList.test.tsx › AS2 each result is a button showing cover, title, authors and year` | same as AS1 (asserts one `search.json` call, its URL, 10 buttons) |
| AS3 < 3 characters: no search | `useOpenLibrarySearch.test.tsx › AS3 fewer than 3 trimmed characters never sends a search (…)` | `AS3 AS4 short text sends nothing; quick typing sends one search` |
| AS4 quick typing → one search after pause | `useOpenLibrarySearch.test.tsx › AS4 keystrokes within 400 ms send one search for the final text` | same as AS3 |
| AS5 result count announced | `useOpenLibrarySearch.test.tsx › SEARCH_MESSAGES › AS5 counts results`; `OpenLibrarySearch.test.tsx › AS5 the status line reads "10 results" / "1 result"` | asserted in the AS1 test |
| AS6 ISBN-13 chosen, lookup fills the year | `openLibrarySearch.test.ts › AS6 pickIsbn prefers the first valid ISBN-13`; `BookFormDialog.test.tsx › AS6 AS13 picking a result fills Title, Author, ISBN-13 and the edition year, keeping the chosen Title and Author` | asserted in the AS1 test (one `/api/books?bibkeys=ISBN:9780201485677` call) |
| AS7 only ISBN-10 → ISBN-10 used | `openLibrarySearch.test.ts › AS7 pickIsbn falls back to the first valid ISBN-10`; `BookFormDialog.test.tsx › AS7 a result with only ISBN-10 fills and looks up the ISBN-10` | — |
| AS8 nothing saved until Save; existing rules apply | `BookFormDialog.test.tsx › AS8 picking never calls onSave; Save passes the filled fields and edition extras` | asserted in the AS1 test (stored catalog unchanged before Save) |
| AS9 no ISBN → Title/Author only, notice, no lookup | `BookFormDialog.test.tsx › AS9 AS13 a result with no ISBN fills Title and Author, clears ISBN, shows the notice and sends no lookup`, `AS9 editing the ISBN clears the notice`, `AS9 picking another result clears the notice`; `IsbnLookup.test.tsx › AS9 IsbnLookupStatus shows the notice while idle` | `AS9 a result without an ISBN asks for it by hand` |
| AS10 no matches message | `openLibrarySearch.test.ts › AS10 empty docs → no-results`, `AS10 every doc skipped → no-results`, `AS10 resolves no-results for search-empty.json`; `OpenLibrarySearch.test.tsx › AS10 AS11 AS12 a no-results answer shows "No books found on Open Library"` | `AS10 AS15 no matches shows its message, passes axe and the form still saves by hand` |
| AS11 network error message | `openLibrary.test.ts › fetchJson › AS11 resolves unreachable when fetch rejects`, `AS11 resolves unreachable for …`; `openLibrarySearch.test.ts › AS11 network error / non-2xx / non-JSON / no docs array → unreachable`, `AS11 … → unreachable`; `OpenLibrarySearch.test.tsx › AS10 AS11 AS12 a unreachable answer shows "Couldn't reach Open Library."` | `AS11 a network error shows its message and the form still saves by hand` |
| AS12 timeout message | `openLibrary.test.ts › fetchJson › AS12 timeout is reported as timeout and clears its timer`; `openLibrarySearch.test.ts › AS12 no answer within timeoutMs → timeout`; `OpenLibrarySearch.test.tsx › AS10 AS11 AS12 a timeout answer shows "Open Library is taking too long to answer."` | `AS12 a search with no answer after 10 seconds shows its message and the form still saves by hand` (`page.clock`) |
| AS13 keyboard only, visible focus | `OpenLibrarySearch.test.tsx › AS13 Enter in the search field does not submit the form`; `BookFormDialog.test.tsx › AS6 AS13 …` (focus on Title), `AS9 AS13 …` (focus on ISBN) | `AS13 AS15 the whole flow works with the keyboard alone` (+ axe state 1) |
| AS14 no horizontal scroll at 320 px | — | `AS14 no horizontal scroll at 320 px with long results showing` |
| AS15 axe clean with results showing | — | axe in `AS13 AS15 …` (state 1) and `AS10 AS15 …` (state 2) |

Edge cases: text shortened below 3 (`useOpenLibrarySearch.test.tsx › edge case shortening below 3
characters cancels the pending search`, `edge case shortening below 3 characters aborts the request in
flight and clears results`); out-of-order answers (`edge case only the latest search's answer is
shown`); new search clears old state (`edge case sending a new search clears earlier results and
message`, `a new search clears an earlier failure message`); more than 10 (`openLibrarySearch.test.ts ›
edge case more than 10 docs are capped at 10`); missing fields (`edge case missing author / year / cover
are left out`, `edge case docs without a title are skipped (…)`, `edge case docs without a title are
skipped and do not count toward the cap`; `SearchResultList.test.tsx › edge case Missing result fields:
the author and year lines are left out`); several authors (`edge case authors joined ", ", blank names
dropped, none → ""` + `BookFormDialog` AS6 fixture); cover fails (`SearchResultList.test.tsx › edge case
a failing cover shows the placeholder`; `BookCover.test.tsx › decorative › edge case Cover fails to load:
an error swaps to the aria-hidden placeholder`; e2e `mockCovers(page, "fail")` in AS14); lookup not
found / fails after pick (`BookFormDialog.test.tsx › edge case the chosen Title, Author and ISBN stay
when the lookup finds nothing`, `edge case the chosen values stay when the lookup fails`); pick while a
lookup is in flight (`edge case picking while a lookup is in flight never applies the older answer`);
fields already typed (`edge case a pick replaces Title, Author and ISBN and never Copies`); duplicate ISBN
(`edge case a picked ISBN already in the catalog is blocked on Save`); long titles (e2e AS14).

Existing tests that change (SC-006): none expected. `lookupIsbn` keeps its signature and outcomes; the
`fetchJson` extraction is verified by the unchanged `openLibrary.test.ts` lookup tests. Tab-order
tests in `catalog-add.spec.ts` / `catalog-lookup.spec.ts` must be checked: the add form gains a first
focusable control (**Search Open Library**) before Title; initial focus stays on Title (`Modal
initialFocusRef`), so forward tab order from Title is unchanged, but a Shift+Tab test from Title would
now land on the new button.

## Project Structure

### Documentation (this feature)

```text
specs/005-open-library-title-search/
├── plan.md                    # This file
├── research.md                # Phase 0: decisions R-01…R-12
├── data-model.md              # Phase 1: SearchResult, SearchOutcome, SearchState, add-form state
├── quickstart.md              # Phase 1: validation guide
├── contracts/
│   ├── search-ui.md           # UI contract: disclosure, panel, results, after-pick, keyboard, axe states
│   └── search-modules.md      # Module contract: Search API shape, new/changed signatures, test helpers
├── checklists/requirements.md # From /speckit-specify
└── tasks.md                   # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── catalog/
│   ├── isbn.ts / isbn.test.ts                                   # CHANGED: export isValidIsbn10/13
│   ├── openLibrary.ts / openLibrary.test.ts                     # CHANGED: fetchJson extracted; lookupIsbn uses it
│   ├── openLibrarySearch.ts / openLibrarySearch.test.ts         # NEW: searchUrl, pickIsbn, toSearchResult, parseSearchBody, searchOpenLibrary
│   └── useOpenLibrarySearch.ts / useOpenLibrarySearch.test.tsx  # NEW: debounce, min length, latest-wins, messages
└── features/catalog/
    ├── OpenLibrarySearch.tsx / OpenLibrarySearch.test.tsx       # NEW: disclosure + panel + status line
    ├── SearchResultList.tsx / SearchResultList.test.tsx         # NEW: list of result buttons
    ├── BookCover.tsx / BookCover.test.tsx                       # CHANGED: decorative prop
    ├── IsbnLookup.tsx / IsbnLookup.test.tsx                     # CHANGED: notice prop on IsbnLookupStatus
    └── BookFormDialog.tsx / BookFormDialog.test.tsx             # CHANGED: search in add mode, applyPick, applyEdition, isbnNotice
tests/
├── fixtures/open-library/
│   ├── search-refactoring.json                # NEW: 10 docs covering every result shape
│   ├── search-empty.json                      # NEW: { numFound: 0, docs: [] }
│   └── refactoring.json                       # NEW: Books API answer for ISBN:9780201485677
└── e2e/
    ├── catalog-open-library-search.spec.ts    # NEW: AS1–AS15
    └── helpers/openLibrary.ts                 # CHANGED: new fixture names, mockOpenLibraryRoutes
```

**Structure Decision**: Keep the single-project layout of features 001–004. Fetching and parsing
stay in `src/catalog/` as pure modules plus one hook; UI in `src/features/catalog/` with colocated
tests. New fixtures sit beside the existing ones so Vitest and Playwright share them. One new e2e
spec for the single story.

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- Constitution re-check after Phase 1 passes on every row (table above).
- Risk 1: Open Library changes `search.json` (field names, the work-level `isbn` list, CORS). Mitigation:
  the parser is total, so a changed shape degrades to "Couldn't reach Open Library." or results without
  ISBNs (hand entry), never a crash; quickstart §3 is the live check.
- Risk 2: the `fetchJson` extraction changes 003 behaviour. Mitigation: refactor only with every
  existing `lookupIsbn` test green before and after (red-green-refactor step of its own in `tasks.md`).
- Risk 3: a pick while a previous lookup is in flight. Mitigation: `applyPick` calls `lookup.cancel()`
  first, so `useIsbnLookup.start` never returns early and an old answer is never applied.
- Risk 4: the unreachable text "Couldn't reach Open Library." now appears in two live regions (search
  status and ISBN status). Tests must scope queries to the search section or the ISBN field's status
  line.
