# Module Contract: Year Filter

**Feature**: `specs/037-catalog-year-filter`. Only new or changed signatures are listed; everything
else in `src/catalog/` and `src/features/catalog/` is unchanged.

## `src/catalog/types.ts` (added)

```ts
/** The catalog list's year selection (data-model.md "YearRange"). View state only, never stored. */
export interface YearRange {
  /** Inclusive lower bound; null = Any. */
  from: number | null;
  /** Inclusive upper bound; null = Any. */
  to: number | null;
  /** Show books with an unknown year while a range is active. */
  includeUnknown: boolean;
}
```

## `src/catalog/catalog.ts` (added; `sortBooks` and `filterBooks` unchanged)

```ts
/** The empty selection: no ends set, unknown years not included. */
export const NO_YEAR_RANGE: YearRange;

/** Distinct non-null years of `books`, ascending (FR-002). Never mutates `books`. */
export function yearOptions(books: readonly Book[]): number[];

/** True when at least one end is set. */
export function isYearRangeActive(range: YearRange): boolean;

/**
 * Clears each end whose year is not in `options` (FR-009, FR-010).
 * Returns `range` itself (same reference) when nothing needs clearing,
 * otherwise a new object; `includeUnknown` is always kept.
 */
export function normalizeYearRange(range: YearRange, options: readonly number[]): YearRange;

/**
 * Keeps books inside the range, both ends inclusive (FR-003); unknown years only
 * when `includeUnknown` (FR-005). An inactive range keeps every book (FR-006).
 * Preserves input order and returns a new array (FR-011).
 */
export function filterBooksByYear(books: readonly Book[], range: YearRange): Book[];
```

Expected values with the sample catalog (options `[1994, 2008, 2017, 2018, 2019]`):

| Range | Titles kept (sorted order) |
|-------|----------------------------|
| `{ from: null, to: null, includeUnknown: false }` | all six |
| `{ from: 2008, to: null, … false }` | Clean Code, Effective Java, Refactoring, The Pragmatic Programmer |
| `{ from: null, to: 2008, … false }` | Clean Code, Design Patterns |
| `{ from: 2008, to: 2017, … false }` | Clean Code, Effective Java |
| `{ from: 2008, to: 2017, … true }` | Clean Code, Effective Java, The Mythical Man-Month |

## `src/features/catalog/YearFilter.tsx` (new)

```ts
interface YearFilterProps {
  /** Ascending, non-empty; the parent does not render YearFilter when empty. */
  options: readonly number[];
  /** Already normalised against `options`. */
  value: YearRange;
  onChange: (next: YearRange) => void;
}
export function YearFilter(props: YearFilterProps): JSX.Element;
```

Presentation only, no state of its own. Each control change calls `onChange` once with the whole
new `YearRange`. UI details: [year-filter-ui.md](./year-filter-ui.md).

## `src/features/catalog/CatalogPage.tsx` (changed)

- New local state: `const [yearRange, setYearRange] = useState<YearRange>(NO_YEAR_RANGE)`.
- Each render:
  ```ts
  const options = yearOptions(books);
  const effectiveRange = normalizeYearRange(yearRange, options);
  if (effectiveRange !== yearRange) setYearRange(effectiveRange); // research R-04
  const shown = filterBooksByYear(filterBooks(sortBooks(books), query), effectiveRange);
  ```
- Renders `<YearFilter options={options} value={effectiveRange} onChange={setYearRange} />` below
  the search/add row only when `options.length > 0`.
- `BookList` receives `shown`; its props and messages are unchanged.

## Unchanged and relied upon

- `useCatalog()` (`books`, `addBook`, `updateBook`, `removeBook`) and storage.
- `sortBooks`, `filterBooks`, `BookList` (including the "No books match “…”" status), `SearchField`.
