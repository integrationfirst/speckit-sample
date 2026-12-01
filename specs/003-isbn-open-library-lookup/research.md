# Research: Look Up a Book by ISBN on Open Library

**Feature**: `003-isbn-open-library-lookup` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

The stack is fixed by the constitution and features 001/002 (Vite 8, React 19, TypeScript strict,
Tailwind v4, Vitest + RTL + jsdom, Playwright + axe-core). No Technical Context item was left as
NEEDS CLARIFICATION; the decisions below settle the design questions the spec leaves to planning.

## R-01 Endpoint: Open Library Books API with `jscmd=data`

- **Decision**: One `GET` per lookup to
  `https://openlibrary.org/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data`, where `{isbn}` is
  `normalizeIsbn(raw)` (hyphens and spaces removed, `x` uppercased). The response is a JSON object
  keyed by `ISBN:{isbn}`; the entry has `title: string`, `authors: {name: string, url: string}[]`
  and `publish_date: string`, any of which may be absent. A `200` with `{}` (no `ISBN:{isbn}` key)
  means **not found**.
- **Rationale**: This is the only Open Library endpoint that returns author **names** in the same
  response; the edition endpoint `/isbn/{isbn}.json` returns only author keys (`/authors/OL…A`),
  which needs one extra request per author and makes the 10-second budget, cancellation and error
  handling harder. "Not found" is an explicit empty object, not a redirect or 404, which matches the
  spec assumption "a response with no record for the ISBN means not found". Open Library's API is
  public, needs no key and is served with permissive CORS headers, so the browser can call it
  directly (spec assumption: no server of our own).
- **Alternatives considered**: `/isbn/{isbn}.json` + `/authors/{key}.json` (N+1 requests, a 404
  for not-found mixed with real errors); `/search.json?isbn=` (search index, may lag, returns
  `first_publish_year` of the work rather than this edition's date); Google Books (not the source
  the spec names).
- **Verification**: the live shape for `9780132350884` is checked by hand once (quickstart §4);
  automated tests never call the real service (FR-015) and use a recorded fixture of this shape.

## R-02 Mapping a record to form values

- **Decision**: A pure `toLookupDetails(entry: unknown)` narrows the entry and returns
  `{ title, author, year }` as **form strings**:
  - `title`: `entry.title` if it is a string, trimmed; otherwise `""`.
  - `author`: the `name` of every element of `entry.authors` that is an object with a non-empty
    string `name`, in array order, joined with `", "`; otherwise `""`.
  - `year`: the first match of `/(?<!\d)\d{4}(?!\d)/` in `entry.publish_date` if it is a string
    ("July 2008" → `"2008"`, "c1999, 2001" → `"1999"`, "12345" → `""`); otherwise `""`.
  An entry that is not a plain object is an **unusable answer** (R-04).
- **Rationale**: FR-004/FR-005 say missing values leave the field empty; returning strings lets the
  form replace title/author/year in one `setValues` without conversion. The year is **not**
  range-checked here: a future year is still filled in and the existing year rule blocks Save
  (edge case "Year that breaks a form rule"). The lookaround keeps a 5-digit number from yielding a
  4-digit "year".
- **Alternatives considered**: `Number(publish_date)` (fails on "July 2008"); `\b\d{4}\b` (word
  boundaries treat `_`/letters inconsistently, lookarounds are exact); returning `Book`-typed values
  (`year: number | null`) and converting back (needless round trip).

## R-03 Timeout and cancellation: one `AbortController` per attempt

- **Decision**: `lookupIsbn(isbn, { signal, fetchFn, timeoutMs = 10_000 })` creates an internal
  `AbortController`, aborts it after `timeoutMs` with `setTimeout`, and also aborts it when the
  caller's `signal` aborts. A timeout resolves to `{ kind: "unreachable" }`; a caller abort resolves
  to `{ kind: "cancelled" }` so callers can distinguish "ignore" from "show error". The timer is
  cleared in `finally`. No automatic retry (spec assumption).
- **Rationale**: FR-009 (stop waiting at ~10 s) and FR-013 (ignore answers after close/ISBN change)
  are both "abort this request"; one mechanism covers both. `setTimeout` (rather than
  `AbortSignal.timeout`) works with Vitest fake timers and Playwright's `page.clock`, so the
  10-second case is tested without waiting 10 real seconds.
- **Alternatives considered**: `AbortSignal.timeout()` + `AbortSignal.any()` (harder to drive with
  fake timers); ignoring late answers with a request counter only (the request would keep running
  and still be counted against the user's connection); `Promise.race` without abort (leaks the
  request).

## R-04 Outcome classification

- **Decision**: `lookupIsbn` never throws; it resolves to a discriminated union
  `found | not-found | unreachable | cancelled` (see [data-model.md](./data-model.md)):
  - `fetch` rejects (network/CORS) → `unreachable`; rejects because of the caller's signal →
    `cancelled`; timeout → `unreachable`.
  - `response.ok === false` (any 4xx/5xx) → `unreachable`.
  - body is not JSON, or not a plain object → `unreachable`.
  - object without the `ISBN:{isbn}` key → `not-found`.
  - key present but its value is not a plain object → `unreachable`.
  - otherwise → `found` with `toLookupDetails(entry)`.
- **Rationale**: Matches FR-008/FR-009 and the "Unexpected answer" edge case exactly; a total
  function keeps the UI free of `try/catch` and is exhaustively unit-testable.
- **Alternatives considered**: throwing typed errors (callers must remember every case; `unknown`
  catch values need narrowing anyway).

## R-05 Where the state lives: `useIsbnLookup` hook inside the add form

- **Decision**: A hook `useIsbnLookup()` in `src/catalog/` owns the lookup status
  (`idle | loading | filled | not-found | unreachable`), the current `AbortController`, and exposes
  `start(isbn, onFound)`, `cancel()` and `status`. It aborts the in-flight request on unmount
  (form closed / Cancel / Escape) and when `cancel()` is called. `BookFormDialog` (add mode only)
  calls `cancel()` whenever the ISBN input changes, and passes an `onFound` callback that replaces
  `title`, `author`, `year` in its `values` (ISBN and copies untouched). Presentation is a small
  `IsbnLookup` component (button, status message, Try again).
- **Rationale**: Principle V — local state in the only component that needs it; data fetching is
  split from presentation (the hook) and from the form (the component), keeping `BookFormDialog`
  focused. Unmount abort satisfies FR-013 for "form closed" with no extra wiring.
- **Alternatives considered**: lifting state into `CatalogPage` (it does not need it); a context
  (one consumer); putting fetch logic directly in `BookFormDialog` (mixes fetching, state and
  presentation — Principle V says extract).

## R-06 Invalid ISBN: reuse the existing rule and message

- **Decision**: Before any request, `isValidIsbn(values.isbn.trim())` is checked. If false, no
  request is made; the form sets `errors.isbn = MESSAGES.isbnInvalid` (the existing copy "Enter a
  valid ISBN-10 or ISBN-13.") and focuses the ISBN input, the same way Save focuses the first invalid
  field. Any earlier lookup message is cleared. The duplicate-ISBN rule is **not** applied at lookup
  time; it applies on Save (FR-007, scenario 12).
- **Rationale**: The spec's "existing 'ISBN is not valid' message" refers to this message; reusing
  `MESSAGES` keeps one copy source. Focusing the field puts the user where they must act and stays
  inside the form (FR-012).
- **Alternatives considered**: running the full `validateField("isbn")` (would also report
  duplicates, which the spec reserves for Save); a new lookup-specific invalid message (two copies
  of the same rule).
- **Interaction with live validation**: after a failed Save, the form re-validates on change. A
  successful lookup changes title/author/year through the same path, so their error messages update
  (e.g. a filled title clears "Enter a title.").

## R-07 Announcements: a polite live region inside the dialog

- **Decision**: `IsbnLookup` renders `<p role="status">` **inside the dialog**, directly after the
  ISBN row, whose text is `""`, `"Looking up…"`, `"Details filled in from Open Library"`,
  `"No book found for this ISBN on Open Library. You can enter the details yourself."` or
  `"Couldn't reach Open Library."`. The **Try again** button sits next to it, outside the live
  region, only in the `unreachable` state. The region is always mounted (empty when idle) so the
  first update is announced. Focus is not moved on success or error (it stays on the button the user
  pressed); if Try again disappears after a successful retry, focus moves to the lookup button.
- **Rationale**: The page-level status region in `CatalogPage` is outside the modal `<dialog>`, which
  `showModal()` makes inert, so it may not be announced; the region must live in the dialog. `status`
  (polite) is right for both progress and errors here because the user stays in control and nothing
  is lost. Keeping focus where it is satisfies FR-012; moving it off a removed Try again button
  prevents focus falling to `<body>`.
- **Alternatives considered**: `role="alert"` for errors (assertive interrupt is not needed; two
  live regions risk double announcement); the page-level status region (inert while the dialog is
  open).

## R-08 Preventing a second lookup: `aria-disabled`, not `disabled`

- **Decision**: While `loading`, the lookup button gets `aria-disabled="true"` and its click
  handler returns early; it is not given the `disabled` attribute.
- **Rationale**: A `disabled` button loses focus (focus falls to `<body>` in Chromium), breaking
  "focus stays in the form" (FR-012, scenario 13). `aria-disabled` keeps it focusable and tells
  screen readers it is unavailable. The hook also ignores `start()` while loading (defence in depth).
- **Alternatives considered**: `disabled` (focus loss); hiding the button (layout shift, focus loss).

## R-09 Layout: ISBN input and button in one wrapping row

- **Decision**: `TextField` gains an optional `action?: ReactNode` rendered after the input in a
  `flex flex-wrap gap-2` row (input `min-w-0 flex-1 basis-48`, button `shrink-0`). The ISBN field
  passes the lookup button as `action` only in add mode. At 320 px the button wraps under the input;
  the status message and Try again sit below the row, `break-words`.
- **Rationale**: FR-001 "next to the ISBN field"; FR-014 320 px rule. Reusing `TextField` keeps the
  label/`aria-describedby` error wiring in one place. Utilities only (Principle IV).
- **Alternatives considered**: a separate `IsbnField` copy of `TextField` (duplicated a11y wiring);
  placing the button below the whole form (not "next to" the field).

## R-10 Testing without the real service

- **Decision**:
  - **Unit (Vitest)**: `openLibrary.ts` is tested with an injected `fetchFn` (`vi.fn`) returning
    `new Response(JSON.stringify(fixture))`, rejecting, returning `500`, returning non-JSON, or never
    settling + `vi.advanceTimersByTime(10_000)`. `src/test/setup.ts` replaces `globalThis.fetch`
    with a function that rejects "Unexpected network call" so a component test that forgets to stub
    fails loudly instead of reaching the network.
  - **Component (RTL)**: `BookFormDialog`/`IsbnLookup` tests stub `globalThis.fetch` with
    `vi.spyOn` per test.
  - **E2E (Playwright)**: a helper `mockOpenLibrary(page, handler)` calls
    `page.route("https://openlibrary.org/**", …)`; every spec that opens the add form installs a
    default route that **aborts** unexpected Open Library requests and counts calls, so "no request
    for an invalid ISBN" is asserted by count = 0. The slow-response case uses `page.clock.install()`
    before `goto`, a route that never fulfils, and `page.clock.runFor(10_000)`.
  - Recorded fixtures live in `tests/fixtures/open-library/` (`clean-code.json`,
    `not-found.json`, `many-authors.json`, `sparse.json`, `text-date.json`) and are imported by
    both suites.
- **Rationale**: FR-015 forbids real calls; injected `fetchFn` keeps the module pure; the global
  guard and the abort-by-default route make accidental real calls fail rather than silently pass.
  Fake clocks keep the suite fast.
- **Alternatives considered**: MSW (a new dev dependency for what `page.route` and a stubbed `fetch`
  already do); waiting 10 real seconds in e2e (slow, flaky); a configurable timeout via env var
  (production code shaped by tests).

## R-11 No new dependencies, no configuration

- **Decision**: No runtime or dev dependency is added. The base URL `https://openlibrary.org` is a
  constant in `openLibrary.ts`; no environment variable is introduced.
- **Rationale**: Principle V and the spec assumption. There is no secret and no per-environment
  value, so README/env documentation (constitution) is unaffected. `package-lock.json` is unchanged.
- **Alternatives considered**: `VITE_OPEN_LIBRARY_URL` (YAGNI; tests intercept the real URL).
