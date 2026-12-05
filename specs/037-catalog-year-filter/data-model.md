# Data Model: Filter the Catalog by Publication Year

**Feature**: `specs/037-catalog-year-filter`. No stored data changes: the catalog envelope
(version 2) and `Book` are unchanged. Everything below is view state or derived data.

## Book (existing, unchanged)

Relevant attributes: `title`, `author`, `year: number | null` (`null` = unknown year). See
`src/catalog/types.ts`.

## YearRange (new, view state)

The staff member's current selection. Lives in `CatalogPage` local state; never stored (spec
assumption: not remembered across reloads).

| Field | Type | Meaning | Initial |
|-------|------|---------|---------|
| `from` | `number \| null` | Lower bound, inclusive; `null` = Any | `null` |
| `to` | `number \| null` | Upper bound, inclusive; `null` = Any | `null` |
| `includeUnknown` | `boolean` | Show books with `year === null` while a range is active | `false` |

**Invariants**

- `from` and `to`, when not `null`, are members of the current year options (enforced by
  `normalizeYearRange`, FR-009).
- `from <= to` when both are set (enforced by disabled options in the UI, FR-004; `from === to` is
  allowed).

**Active**: a range is active when `from !== null || to !== null`. When inactive every book is
shown and `includeUnknown` has no effect (FR-006).

## Year options (new, derived)

`yearOptions(books): number[]` — distinct non-null `year` values, ascending (FR-002). Recomputed
every render from `books`, so it follows every add, edit and delete immediately (FR-008). Empty
list ⇒ the Year filter is not rendered (FR-010).

## Filtering rule (FR-003, FR-005, FR-006)

For a book `b` and range `r`:

| Range state | `b.year === null` | `b.year` is a number |
|-------------|-------------------|----------------------|
| inactive | shown | shown |
| active | shown only if `r.includeUnknown` | shown if `(r.from === null \|\| b.year >= r.from) && (r.to === null \|\| b.year <= r.to)` |

Combined with search: a book is listed only if it passes `filterBooks` **and** this rule (FR-007).
Order is that of `sortBooks` (FR-011).

## State transitions of YearRange

| Event | Result |
|-------|--------|
| Choose From = y | `from = y` (only years `<= to` are selectable) |
| Choose To = y | `to = y` (only years `>= from` are selectable) |
| Choose Any on an end | that end = `null` |
| Toggle unknown-year checkbox | `includeUnknown` flipped |
| Books change so `from` (or `to`) is no longer in options | that end = `null`; other end kept if still present (FR-009) |
| Books change so options become empty | `from = to = null`; filter hidden (FR-010) |

## Sample catalog reference (acceptance scenarios)

| Title | Year |
|-------|------|
| Clean Code | 2008 |
| Design Patterns | 1994 |
| Effective Java | 2017 |
| Refactoring | 2018 |
| The Mythical Man-Month | unknown |
| The Pragmatic Programmer | 2019 |

Year options: `[1994, 2008, 2017, 2018, 2019]`.
