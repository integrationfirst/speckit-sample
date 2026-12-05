# Module Contract: subject filtering logic

**Feature**: `specs/036-catalog-subject-filter` | File: `src/catalog/catalog.ts` (pure, no React,
no I/O) | Tests: `src/catalog/catalog.test.ts`

Existing exports `sortBooks` and `filterBooks` are unchanged.

```ts
/** Case- and space-insensitive key; "" for a blank subject (research R-03). */
export function subjectKey(subject: string): string;

export interface SubjectOption {
  key: string;
  label: string;
  count: number;
}

/**
 * Distinct non-blank subjects across `books`, grouped by key, labelled with the
 * most-used spelling (ties: collator, then code-unit order), counted once per
 * book, sorted A–Z by label (research R-04). Books without subjects add nothing.
 */
export function subjectOptions(books: readonly Book[]): SubjectOption[];

/**
 * Books (input order kept) having ≥ 1 subject whose key is in `selected`.
 * An empty `selected` returns a copy of every book.
 */
export function filterBySubjects(
  books: readonly Book[],
  selected: readonly string[],
): Book[];

/** `selected` without keys that have no option; returns the same array when nothing is dropped. */
export function keepAvailable(
  selected: readonly string[],
  options: readonly SubjectOption[],
): readonly string[];
```

Returning the same array from `keepAvailable` when nothing changes lets the page skip a state update.

## Component contract: `SubjectFilter`

File: `src/features/catalog/SubjectFilter.tsx` (presentational, no catalog access).

```ts
interface SubjectFilterProps {
  options: readonly SubjectOption[]; // non-empty; the page renders the hint instead when empty
  selected: readonly string[];       // keys
  onChange: (selected: readonly string[]) => void;
}
```

`CatalogPage` owns `selected`, prunes it on catalog change (research R-06) and passes the pruned
selection to `BookList` filtering. `BookList` gains an optional `subjectsSelected: boolean` prop (or
equivalent) only to choose the no-results wording (research R-08).
