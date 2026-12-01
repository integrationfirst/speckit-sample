# Research: Library Management — Book Catalog

**Feature**: `002-library-book-catalog` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

The stack is fixed by the constitution and by feature `001-init-react-ts-tailwind` (Vite, React 19,
TypeScript strict, Tailwind v4, Vitest + React Testing Library + jsdom, Playwright + axe-core). No
Technical Context item was left as NEEDS CLARIFICATION; the decisions below settle the open design
questions the spec leaves to planning.

## R-01 No new runtime dependencies

- **Decision**: Build the feature with `react` and `react-dom` only. ISBN checks, validation,
  persistence, sorting and filtering are small hand-written modules.
- **Rationale**: Principle V requires every new runtime dependency to be justified. Each need is a
  few dozen lines of pure TypeScript that is easy to unit-test; a library would add more surface
  than it removes.
- **Alternatives considered**: `zod` for stored-data parsing (a hand-written type guard covers 5
  fields); `react-hook-form` (one form with 5 fields and save-time validation); an ISBN package
  (the check-digit algorithms are short and well defined); a headless dialog library (native
  `<dialog>` covers it, see R-04).

## R-02 Persistence: `localStorage`, versioned JSON envelope

- **Decision**: Store the catalog under the key `library-catalog` as
  `{"version": 1, "books": Book[]}`. Reading returns one of three states: `missing` (key absent),
  `stored` (valid envelope, possibly empty) or `unreadable` (JSON error, wrong shape, wrong version,
  any invalid book, duplicate ids, or storage access throws). `missing` and `unreadable` both show the
  sample books (FR-006, FR-008); `stored` with `[]` shows the empty state (FR-007). Every
  successful add, edit and remove writes the whole catalog immediately (FR-005). A write failure
  (quota, disabled storage, privacy mode) is caught and ignored, so the session keeps working in
  memory (edge case "storage unavailable").
- **Rationale**: Synchronous, available everywhere, more than enough for hundreds of books
  (~200 bytes each). The version field allows a later migration without guessing. Treating any
  invalid entry as "whole catalog unreadable" is what the spec asks for.
- **Alternatives considered**: IndexedDB (asynchronous API, more code, no benefit at this size);
  storing a bare array (no room for future migrations); keeping valid books and dropping invalid ones
  (contradicts the "partly damaged data" edge case).
- **Unreadable data is not overwritten on load**: the samples are shown in memory; the stored value
  is replaced only on the next successful change. This avoids destroying data on a read bug while
  still satisfying FR-008.

## R-03 State ownership: one `useCatalog` hook, no context

- **Decision**: A `useCatalog()` hook owns the book array (initialised lazily from storage) and
  exposes `books`, `addBook`, `updateBook`, `removeBook`. `CatalogPage` calls it and passes data and
  callbacks down one or two levels. Search text is local state in `CatalogPage`. Sorting and
  filtering are pure functions applied at render time.
- **Rationale**: Principle V: local state by default; no two distant components need the same state.
  Pure functions keep sorting and filtering unit-testable without React.
- **Alternatives considered**: React context or a store (not needed); `useReducer` (the three
  operations are trivial setter updates; can be adopted later without changing the hook's API).

## R-04 Dialogs: native `<dialog>` with `showModal()`

- **Decision**: A small `Modal` component wraps `<dialog>`; it calls `showModal()` on mount and
  `close()` on unmount, listens to the `cancel` event (Escape) to call `onCancel`, and is labelled by
  its heading via `aria-labelledby`. The add/edit form and the remove confirmation each render inside
  `Modal`. The page renders at most one of them, driven by a single `dialog` state in `CatalogPage`
  (`null | {kind:"add"} | {kind:"edit", bookId} | {kind:"remove", bookId}`).
- **Rationale**: `showModal()` gives focus containment, makes the rest of the page inert, maps Escape
  to cancel and renders in the top layer, all natively and accessibly. A single `dialog` state makes
  "only one form or confirmation at a time" structural rather than a rule to remember.
- **Alternatives considered**: An inline panel (no focus containment; background stays operable, so
  a second form could be opened); a hand-rolled focus trap (more code and more a11y risk).
- **Test environment**: jsdom (27.x) implements `HTMLDialogElement` but not `showModal()`/`close()`
  (verified). `src/test/setup.ts` adds a minimal polyfill that toggles the `open` attribute and
  dispatches `close`. Escape is tested in components by firing a `cancel` event on the dialog, and
  for real in Playwright.

## R-05 Focus management after closing

- **Decision**:
  - Cancel (add, edit or remove), and save after edit: focus returns to the control that opened the
    dialog (the "Add book" button, or that book's "Edit"/"Remove" button). If that button is no
    longer rendered (an edited book no longer matches the active search), focus the list heading.
  - Save after add: focus returns to the "Add book" button, and a polite status message announces
    "Added “<title>”." (FR-020 allows "the newly added book or the add control"; the add control
    always exists even when a search hides the new book.)
  - Confirm remove: focus moves to the catalog list heading (`h2`, `tabIndex={-1}`), and the status
    message announces "Removed “<title>”." (FR-020 allows "the next book or the list heading"; the
    heading exists even when the catalog becomes empty.)
- **Rationale**: Deterministic targets that always exist, so focus never falls back to `<body>`.
  The status region makes the outcome perceivable for screen-reader users.
- **Implementation note**: `CatalogPage` keeps a ref map from `bookId` to its Edit/Remove buttons
  plus refs for the Add button and the heading, and moves focus in an effect after the dialog
  unmounts (the native dialog's own focus restoration is not relied on, since the opener may have
  re-rendered).

## R-06 ISBN validation and normalisation

- **Decision**: `normalizeIsbn(raw)` removes spaces and hyphens and uppercases a trailing `x`.
  `isValidIsbn(raw)` accepts a normalised value that is either 10 characters (9 digits + digit or
  `X`, weighted sum 10..1 divisible by 11) or 13 digits (weights alternating 1,3, sum divisible by 10).
  Uniqueness compares normalised values and skips the book being edited (US4-AS3). ISBN-10 and
  ISBN-13 forms of the same book are distinct (spec assumption). The ISBN is stored and displayed as
  entered, trimmed.
- **Rationale**: Matches FR-014 and the edge cases exactly. Storing the display form honours "ISBNs
  are shown as the staff member entered them".
- **Alternatives considered**: Storing only the normalised value (loses the entered formatting);
  converting ISBN-10 to ISBN-13 for uniqueness (contradicts the spec assumption).

## R-07 Form validation model

- **Decision**: `validateBookInput(input, {books, editingId, currentYear})` is a pure function that
  returns either `{ok: true, value: BookFields}` (trimmed and parsed) or `{ok: false, errors}` with a
  message per invalid field. It runs on submit. After a failed submit, each field re-validates as it
  changes so its message clears once fixed; nothing is saved until the whole form is valid. Inputs
  use `type="text"` with `inputMode="numeric"` for year and copies so that the app, not the browser,
  decides validity and messages; the `<form>` uses `noValidate`.
- **Rationale**: One pure function serves add and edit and is exhaustively unit-testable for every
  boundary in the spec (year = current year, next year, 3 or 5 digits; copies 1, 0, -1, 1.5, "abc").
  `type="number"` would let the browser silently drop text like `1.5e1` or `abc` and show
  inconsistent native bubbles.
- **Current year**: passed in from `new Date().getFullYear()` at submit time, so tests can fix it.
- **Messages** (exact text, used by tests):
  - Title: "Enter a title."
  - Author: "Enter an author."
  - ISBN invalid or missing: "Enter a valid ISBN-10 or ISBN-13."
  - ISBN duplicate: "A book with this ISBN already exists."
  - Year: "Enter a 4-digit year no later than <currentYear>, or leave it empty."
  - Copies: "Copies must be a whole number of 1 or more."

## R-08 Accessible error presentation

- **Decision**: Each field is a `<label>` + `<input>`; on error the input gets `aria-invalid="true"`
  and `aria-describedby` pointing to its message element (`<p id=...>`), rendered directly below the
  input in red-700 text with a text prefix, never colour alone. After a failed submit, focus moves to
  the first invalid field in form order (title, author, ISBN, year, copies). Focusing it makes screen
  readers announce the label, value and description, which satisfies "announced to screen-reader
  users" without a separate live region.
- **Rationale**: FR-015 asks for the message to be part of the field's description; this is the
  standard ARIA pattern and is testable with `toHaveAccessibleDescription`.
- **Alternatives considered**: An error summary list at the top of the form (extra UI the spec does
  not ask for; YAGNI).

## R-09 Sorting and search

- **Decision**: `sortBooks` uses `Intl.Collator("en", {sensitivity: "base"})` on title, then on
  author, then on id for a fully stable order. `filterBooks(books, query)` trims the query; an empty
  result means "all books"; otherwise it keeps books whose title or author contains the query, compared
  with `toLocaleLowerCase("en")`. Filtering runs on every keystroke without debounce.
- **Rationale**: Case-insensitive ordering and ties-by-author per FR-003. Filtering 200 books is
  well under a millisecond, far inside SC-003's 0.5 s, so no debounce or `useDeferredValue` (YAGNI).
- **"No results" announcement**: a `role="status"` region inside the catalog section shows
  "No books match “<query>”." when filtering removes everything; the empty-catalog message
  ("The catalog has no books yet.") is different text, as FR-010 requires.

## R-10 Book identity

- **Decision**: `id = crypto.randomUUID()` assigned when a book is added; sample books have fixed ids
  (`sample-1` … `sample-6`) so tests can reference them.
- **Rationale**: Stable identity independent of editable fields (Key Entities). `crypto.randomUUID`
  is available in all evergreen browsers in secure contexts (`localhost` counts) and in the Vitest
  jsdom environment (verified).
- **Alternatives considered**: Using the ISBN as id (the ISBN is editable); an incrementing counter
  (must be persisted and reconciled).

## R-11 Sample books

- **Decision**: Six well-known software books with check-digit-verified ISBNs (verified during
  planning), one with no year and one using an ISBN-10:

  | id | Title | Author | ISBN | Year | Copies |
  |----|-------|--------|------|------|--------|
  | sample-1 | Clean Code | Robert C. Martin | 978-0-13-235088-4 | 2008 | 3 |
  | sample-2 | Design Patterns | Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides | 0-201-63361-2 | 1994 | 2 |
  | sample-3 | Effective Java | Joshua Bloch | 978-0-13-468599-1 | 2017 | 2 |
  | sample-4 | Refactoring | Martin Fowler | 978-0-13-475759-9 | 2018 | 1 |
  | sample-5 | The Mythical Man-Month | Frederick P. Brooks Jr. | 0-201-83595-9 | *(none)* | 1 |
  | sample-6 | The Pragmatic Programmer | David Thomas, Andrew Hunt | 978-0-13-595705-9 | 2019 | 4 |

- **Rationale**: Covers ISBN-10 and ISBN-13 display, a missing year (US1-AS5), and the spec's own
  duplicate-ISBN example (`9780134685991` = Effective Java). Long multi-author names exercise
  wrapping at 320 px.

## R-12 Page copy and structure

- **Decision**: Header (and document `<title>`) shows **"Library Catalog"**; the footer becomes
  "© Library Catalog". Main contains an `h1` "Book catalog", the search field, an "Add book" button,
  a section headed by an `h2` "Books" (with the visible count, e.g. "Books (6)") and the list. Each
  book is an `<li>` with an `h3` title and a `<dl>` for author, ISBN, year ("Not known" when absent)
  and copies, plus "Edit" and "Remove" buttons whose accessible names include the title
  (`aria-label="Edit Clean Code"`) so they are distinguishable.
- **Rationale**: Keeps one `h1` per page (already tested by feature 001), heading order h1→h2→h3,
  and a card list that reflows at 320 px without horizontal scrolling (a 5-column table would not).
- **Alternatives considered**: A `<table>` (needs horizontal scrolling or a responsive rewrite on
  phones).

## R-13 Existing tests from feature 001

- **Decision**: Update `src/App.test.tsx` and `tests/e2e/home.spec.ts` to the new app name and main
  content (welcome text replaced by the catalog; landmarks, single `h1`, 320/1280 px and axe checks
  kept). `tests/e2e/zz-manual-v3.spec.ts` is a manual screenshot probe that writes to `/tmp` and
  asserts nothing; remove it in the first story (it is not part of any acceptance scenario and runs
  on every `test:e2e`).
- **Rationale**: FR-001 replaces the welcome message, so the old assertions would fail; keeping the
  structural checks preserves feature 001's guarantees.

## R-14 End-to-end test isolation

- **Decision**: Playwright gives each test a fresh browser context, so storage starts empty (first
  visit). Tests that need a specific stored catalog (empty, unreadable, 200 books) seed it with
  `page.addInitScript` before `page.goto("/")`. Reload persistence is checked with `page.reload()`
  in the same context.
- **Rationale**: Deterministic, no cross-test leakage, no app-side test hooks.
