# Research: Find a Book on Open Library by Title or Author

**Feature**: `005-open-library-title-search` | **Plan**: [plan.md](./plan.md)

All Technical Context items were resolved from the existing code (features 002–004), the issue
text (#18, which fixes the request URL), and Open Library's public Search API behaviour. No item is
left as NEEDS CLARIFICATION.

## R-01 Request: `search.json` with a fixed field list

- **Decision**: `GET https://openlibrary.org/search.json?q={text}&fields=key,title,author_name,first_publish_year,isbn,cover_i&limit=10`,
  built with `URLSearchParams` from the **trimmed** text (so spaces, `&`, `#`, `+` and non-ASCII
  are encoded). Header `Accept: application/json`, no credentials, no API key.
- **Rationale**: This is the exact request the issue names. `fields` keeps the answer small (work
  documents otherwise carry hundreds of keys); `limit=10` matches FR-003. `search.json` answers
  CORS requests from any origin, like the Books API used by 003.
- **Alternatives considered**: `title=`/`author=` parameters (two fields, or guessing which one the
  staff member meant; `q` already matches both); `jscmd`-style Books API (has no text search).

## R-02 Shared fetch with timeout and cancellation (`fetchJson`)

- **Decision**: Extract the abort/timeout block of `lookupIsbn` into an exported helper in
  `src/catalog/openLibrary.ts`:
  `fetchJson(url, { signal?, fetchFn?, timeoutMs? }) → { kind: "ok"; body: unknown } | { kind: "unreachable" } | { kind: "timeout" } | { kind: "cancelled" }`.
  It never rejects. Abort reasons keep recording the first cause (`TIMED_OUT` → `timeout`,
  `CALLER_ABORTED` → `cancelled`, anything else, a non-2xx status or a body that is not JSON →
  `unreachable`). `lookupIsbn` maps `timeout` to `unreachable`, so its behaviour is unchanged.
- **Rationale**: The search needs exactly the 003 logic but must tell a timeout apart (FR-010:
  three distinct messages). One copy of the subtle abort logic is safer than two; the existing
  `openLibrary.test.ts` lookup tests guard the refactor (SC-006).
- **Alternatives considered**: Copying the block into the search module (two places to get abort
  races right); changing `LookupOutcome` to add `timeout` (would change 003 messages, which share one
  text for network error and timeout by design).

## R-03 Narrowing a search document to a `SearchResult`

- **Decision**: A total function `toSearchResult(doc: unknown, index: number): SearchResult | null`:

  | Field | Source | Rule |
  |-------|--------|------|
  | `title` | `title` | trimmed string; if missing or empty the document is **skipped** (`null`) |
  | `author` | `author_name` | non-empty trimmed strings, in order, joined `", "`; `""` if none |
  | `firstPublishYear` | `first_publish_year` | kept if an integer 1–9999; otherwise absent |
  | `isbn` | `isbn` | see R-04; absent if no usable ISBN |
  | `coverId` | `cover_i` | kept if a safe integer ≥ 1 (`isPositiveInteger`); otherwise absent |
  | `key` | `key` | the string if it matches `^/works/OL\d+W$`, else `result-{index}` (React key only, never shown or linked) |

  `parseSearchBody(body)` → `unreachable` if `body` is not an object or `docs` is not an array;
  otherwise the non-null results, capped at 10; zero results → `no-results`. `numFound` is ignored.
- **Rationale**: Same "parse from `unknown`, never throw" rule as 003 R-02 / 004 R-02. A result
  needs a title to be worth choosing (Title is required by the form); missing author, year or cover
  still show (edge case "Missing result fields"). The cap is enforced locally too, in case the
  service ignores `limit` (edge case "More than 10 matches").
- **Alternatives considered**: Showing "Untitled" for documents without a title (fills the form with
  a placeholder title nobody wants); treating a malformed document as an unusable answer (one bad
  document would hide nine good ones).

## R-04 Choosing the ISBN

- **Decision**: From `isbn` (if an array), take strings in the order Open Library lists them,
  normalise each with `normalizeIsbn`, and pick the first **valid ISBN-13** (13 digits, correct check
  digit); if there is none, the first **valid ISBN-10**; otherwise no ISBN. Invalid entries are
  skipped. `isValidIsbn10` / `isValidIsbn13` in `src/catalog/isbn.ts` become exported (they already
  exist).
- **Rationale**: FR-006 asks for the first ISBN-13, else the first ISBN-10, in Open Library's order
  (spec assumption). Validating the check digit guarantees the chosen value passes the form's
  existing ISBN rule and can be looked up (FR-007) — an invalid "ISBN" would otherwise show the 003
  "invalid ISBN" error after a pick that promised a filled-in ISBN.
- **Alternatives considered**: Taking `isbn[0]` by length only (lets malformed data through); trying
  to pick the "best" edition (spec assumption rules it out).

## R-05 Debounce, minimum length and "latest answer wins" (`useOpenLibrarySearch`)

- **Decision**: A hook in `src/catalog/useOpenLibrarySearch.ts` owns one timer and one
  `AbortController`:
  - `setQuery(text)` on every keystroke: clears the pending timer and aborts any in-flight request.
    If `text.trim().length < 3` it also clears results and messages (status `idle`) and stops.
    Otherwise it starts a 400 ms timer.
  - When the timer fires: clear earlier results and messages (status `searching`), then call
    `searchOpenLibrary(trimmed, { signal })`. The answer is applied only if its controller is still
    the current one (same guard as `useIsbnLookup`); `cancelled` answers are ignored.
  - `dismiss()` hides results and messages without touching the query (after a pick).
  - Unmount clears the timer and aborts.
- **Rationale**: FR-002 (one request per pause, ≥ 3 trimmed characters), FR-011 and the edge cases
  "Text shortened below 3 characters", "Out-of-order answers" and "New search clears old state".
  Aborting at the keystroke means a stale answer can never arrive; the controller check is a second
  guard. Earlier results stay visible while the staff member is still typing and are cleared when
  the next search is sent, so the list does not flicker on every key.
- **Alternatives considered**: A debounce library (new dependency, Principle V); clearing results on
  every keystroke (flicker, and the result count would be re-announced constantly); keeping the
  in-flight request and discarding its answer later (wasted request, harder to test).

## R-06 Filling the form from a pick

- **Decision**: `BookFormDialog` gets `applyPick(result)`:
  1. `lookup.cancel()` and drop earlier extras (`setLookedUp(undefined)`), as when the ISBN is edited.
  2. Set Title ← `result.title`, Author ← `result.author`, ISBN ← `result.isbn ?? ""`. Year and Copies
     are not touched at this point. If the form was already submitted once, re-validate those three
     fields (same pattern as `applyLookup`).
  3. With an ISBN: clear the pick notice, move focus to Title, and call
     `lookup.start(result.isbn, applyEdition)`. `applyEdition` applies **only the year** and the
     extras from the edition; Title and Author stay as chosen.
  4. Without an ISBN: show the notice "This book has no ISBN on Open Library. Enter the ISBN by
     hand." in the ISBN status line and move focus to the ISBN field. No lookup.
- **Rationale**: AS6 says Title and Author come *from the result* and the year and extra details
  from the edition. The 003 `applyLookup` replaces Title and Author too, and an edition record with
  no `authors` would blank the Author just filled from the search. Restricting the edition to Year +
  extras matches the spec literally and avoids that. Everything else about the lookup (one at a
  time, cancel on ISBN edit, the 003 status messages and Try again) is reused unchanged (FR-007).
  Clearing the ISBN on a no-ISBN pick follows "choosing a result replaces whatever was in Title,
  Author and ISBN" and stops another book's ISBN being saved with this title. Focus moves before the
  results list unmounts, so it never falls to `<body>` (same concern as 003 R-07).
- **Alternatives considered**: Re-using `applyLookup` as is (blanks/overwrites the chosen Title and
  Author); filling Year from `first_publish_year` (spec says the year comes from the edition; the
  work's first year is often a different edition's).

## R-07 Where the "no ISBN" notice lives

- **Decision**: `IsbnLookupStatus` gains an optional `notice?: string` prop, shown in its existing
  always-mounted `role="status"` paragraph when the lookup status is `idle`. The form clears the
  notice when the ISBN is edited, when another result is picked, and when a lookup starts.
- **Rationale**: The spec puts the message "next to the ISBN field" and requires it announced; that
  live region already exists there, so no second region competes with it.
- **Alternatives considered**: Showing it as an ISBN validation error (it is guidance, not an error,
  and errors only appear after Save in this form); a new live region (two regions next to one field).

## R-08 The search panel UI

- **Decision**: In add mode only, above Title, a disclosure button **Search Open Library**
  (`aria-expanded`, `aria-controls`). Opening mounts a `<section aria-label="Search Open Library">`
  with a labelled text input ("Title or author"), a `role="status"` line, and — when there are
  results — `<ul aria-label="Open Library results">` of `<li><button type="button">`. Focus moves to
  the input when the panel opens (AS1). Closing the panel unmounts it, which cancels any pending
  search and resets it. Details in [contracts/search-ui.md](./contracts/search-ui.md).
  - The input is `type="text"` with `enterKeyHint="search"`; **Enter** in it is prevented so it
    never submits the add form.
  - Status text: `"1 result"` / `"{n} results"`, `"No books found on Open Library"`,
    `"Couldn't reach Open Library."`, `"Open Library is taking too long to answer."`; empty while
    idle or searching.
  - Each result button shows a decorative small cover (`BookCover` with `alt=""`), then the title,
    authors and "First published {year}" (each line only when present). Its accessible name is that
    text.
- **Rationale**: Real buttons give keyboard use and visible focus for free (FR-005, AS13). A
  decorative cover keeps the button name readable (otherwise every name would start "Cover of …").
  `type="text"` avoids the native search box's own Escape-to-clear competing with the dialog's
  Escape-to-close. Preventing Enter stops an accidental Save from inside the search.
- **Alternatives considered**: ARIA combobox/listbox (much more keyboard handling to get right; the
  issue asks for "a list of buttons"); a separate search dialog (nested modal, focus juggling).

## R-09 `BookCover` in results

- **Decision**: `BookCover` gains `decorative?: boolean`; when true the image has `alt=""`. Size
  `small`, lazy-loaded, same `?default=false` URL and error fallback as 004.
- **Rationale**: Reuses the 004 placeholder and failure behaviour (edge case "Cover fails to load")
  with no new component.
- **Alternatives considered**: A separate result-thumbnail component (duplicates the fallback logic).

## R-10 Layout at 320 px

- **Decision**: Result buttons are `w-full` flex rows (`flex gap-3 text-left`), the text column is
  `min-w-0 flex-1 break-words`, covers keep their fixed 48 × 72 box. The panel adds no fixed widths.
- **Rationale**: Long titles and author lists wrap (edge case "Long titles"), nothing forces
  horizontal scroll (FR-012, AS14). Same approach as 004 R-10.
- **Alternatives considered**: Truncating with ellipsis (hides the information needed to choose).

## R-11 Testing without the real service

- **Decision**:
  - Unit (Vitest): `searchOpenLibrary` with an injected `fetchFn` and small `timeoutMs`;
    `useOpenLibrarySearch` and the components with `vi.useFakeTimers()` and a mocked module
    (`vi.mock("../../catalog/openLibrarySearch")`) or an injected fetch, as the 003 tests do;
    `fetchJson` tests for each outcome.
  - E2E (Playwright): extend `mockOpenLibrary` usage with a router that answers `/search.json` and
    `/api/books` from fixtures and aborts anything else; `mockCovers(page, "image" | "fail")` for
    covers. Timeout uses `page.clock` exactly as `catalog-lookup.spec.ts` does (install at real time,
    `runFor(400)` then `runFor(10_000)`). The debounce test types with `pressSequentially` (no delay)
    and asserts `calls() === 1` after waiting past the pause.
  - New fixtures in `tests/fixtures/open-library/`: `search-refactoring.json` (exactly 10 docs, so
    "10 results" is announced, covering ISBN-13 + ISBN-10, ISBN-10 only, no ISBN, missing
    author/year/cover, several authors, a long title; the first doc is Refactoring with ISBNs
    `0201485672` and `9780201485677`),
    `search-empty.json` (`{ "numFound": 0, "docs": [] }`), and `refactoring.json` (Books API answer
    for `ISBN:9780201485677` with a `publish_date`, used after a pick).
- **Rationale**: FR-013 (no real Open Library or covers in tests); reuses the 003/004 helpers and
  patterns so failures look familiar.
- **Alternatives considered**: MSW (new dev dependency for something `page.route` and injected
  `fetchFn` already cover).

## R-12 Load on Open Library

- **Decision**: No caching and no retry. Requests only after a 400 ms pause with ≥ 3 characters,
  at most 10 documents with 6 fields each, and the in-flight request is aborted when the text
  changes.
- **Rationale**: Keeps traffic to one small request per pause, in line with Open Library's request
  to keep automated use light. A cache is YAGNI for a staff form (Principle V).
- **Alternatives considered**: An in-memory cache of recent queries (state and invalidation for no
  stated need).
