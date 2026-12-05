# Research: Filter the Catalog by Publication Year

**Feature**: `specs/037-catalog-year-filter` (GitHub story #37, epic #35)

The Technical Context had no open NEEDS CLARIFICATION items; the stack is fixed by the constitution
and features 001–019. The decisions below settle the design choices the spec leaves open.

## R-01 Where the filtering rules live

- **Decision**: Add pure functions next to `filterBooks` in `src/catalog/catalog.ts`:
  `yearOptions`, `normalizeYearRange`, `isYearRangeActive` and `filterBooksByYear`. The `YearRange`
  type goes in `src/catalog/types.ts` with the other data-model types.
- **Rationale**: FR-013 and the spec's assumptions ask for pure, unit-tested logic beside
  `filterBooks`. Keeping it out of React makes FR-002…FR-006 and FR-009 testable without rendering.
- **Alternatives considered**: a `useYearFilter` hook (mixes state with rules, harder to unit test);
  one combined `filterBooks(books, query, range)` (changes an existing signature used by tests for
  no gain).

## R-02 Controls: native `<select>` and checkbox inside a `<fieldset>`

- **Decision**: A `<fieldset>` with `<legend>Year</legend>` holding two labelled native `<select>`
  elements (**From**, **To**), each with a first option **Any** (`value=""`), followed by one option
  per year; then a labelled checkbox **Include books with unknown year**. Out-of-range options carry
  the `disabled` attribute.
- **Rationale**: Native controls give keyboard operation, visible labels, screen-reader names and
  non-selectable disabled options for free (FR-004, FR-012, SC-004). Browsers skip disabled options
  for both mouse and keyboard, so an impossible range cannot be produced. No dependency needed.
- **Alternatives considered**: a custom listbox/combobox (much more code and a11y risk); number
  inputs (allow years that don't exist, contradicting FR-002); a range slider (poor for sparse
  years and keyboard precision).

## R-03 "Open the Year filter" — always visible, no disclosure

- **Decision**: The fieldset is always shown under the search row whenever at least one book has a
  year. "Open the From choices" in the acceptance scenarios means opening the native select.
- **Rationale**: SC-002 counts "open filter, choose From, choose To" as at most 3 interactions;
  with no disclosure button the task takes 2. A toggle would add state, focus management and a test
  surface that no scenario requires (YAGNI).
- **Alternatives considered**: a `<details>` disclosure (extra click, extra focus rules).

## R-04 Clearing a vanished year (FR-009) without an effect

- **Decision**: `CatalogPage` keeps `yearRange` in local state. Each render computes
  `options = yearOptions(books)` and `normalized = normalizeYearRange(yearRange, options)`.
  `normalizeYearRange` returns **the same object** when nothing changes and a new object with the
  missing end(s) set to `null` otherwise. If `normalized !== yearRange`, the page calls
  `setYearRange(normalized)` during render (React's "adjusting state when a prop changes" pattern)
  and filters with `normalized` in the same pass.
- **Rationale**: The cleared end must stay cleared even if the year later comes back (a purely
  derived value would silently re-apply it). Adjusting during render avoids a frame where the list
  is filtered by a year that no longer exists and avoids `useEffect` for derived state, which the
  React Hooks lint rules discourage. It also covers edits, deletes and future adds uniformly — no
  changes to `useCatalog`.
- **Alternatives considered**: clearing inside the edit/remove handlers (misses any future code
  path that changes books); `useEffect` sync (one stale render, lint warning risk); deriving only
  (re-applies a year that returns).

## R-05 When the filter is hidden (FR-010)

- **Decision**: When `yearOptions(books)` is empty, `YearFilter` is not rendered and
  `normalizeYearRange` returns `{ from: null, to: null, includeUnknown }` — both ends cleared, so no
  range applies. `includeUnknown` is kept (it has no effect without a range, FR-006).
- **Rationale**: Normalising against an empty option list clears both ends by the same rule as
  FR-009, so FR-010 needs no special case.
- **Alternatives considered**: resetting `includeUnknown` too (no requirement; it is invisible and
  harmless).

## R-06 Filtering order and the empty state

- **Decision**: List = `filterBooksByYear(filterBooks(sortBooks(books), query), normalized)`. Both
  filters use `Array.prototype.filter`, so order is kept (FR-011) and inputs are never mutated.
  `BookList` and its "No books match “…”" message are unchanged.
- **Rationale**: Because options only contain existing years and impossible ranges are blocked, a
  year range alone always matches at least one book; an empty list can only happen with non-blank
  search text, so the existing message (which quotes the search text) stays correct. The heading
  keeps showing the catalog total, as it does for search.
- **Alternatives considered**: a new "No books match these filters" message (no scenario asks for
  it; would change feature 002 tests).

## R-07 Option values and parsing

- **Decision**: Option `value` is the year as a decimal string; `""` means Any. The component
  converts with `value === "" ? null : Number(value)`. Option text is the year itself.
- **Rationale**: Only values the component rendered can be selected, so no validation is needed
  (the spec introduces no new year validation).

## R-08 Test strategy

- **Decision**:
  - Unit (`src/catalog/catalog.test.ts`): `yearOptions`, `normalizeYearRange`,
    `isYearRangeActive`, `filterBooksByYear` against the sample books plus edge cases.
  - Component (`src/features/catalog/YearFilter.test.tsx`): labels, Any option, disabled options,
    `onChange` payloads, checkbox.
  - Integration (`src/features/catalog/CatalogPage.test.tsx`): combined with search, auto-clear on
    edit/delete, hidden when no years, order kept.
  - E2E (`tests/e2e/catalog-year-filter.spec.ts`): user-visible scenarios, keyboard-only flow at
    320 px, axe with a range set, no horizontal scroll, stored catalog unchanged.
- **Keyboard note**: Playwright's `selectOption` is not keyboard input. The keyboard test reaches
  each control with `Tab` and changes selects with `ArrowDown`/`ArrowUp` on the focused, closed
  select (Chromium changes the value and skips disabled options), and toggles the checkbox with
  `Space`.
- **Rationale**: Mirrors the split used by features 012/019 and the constitution (every scenario
  mapped to ≥ 1 automated test).
