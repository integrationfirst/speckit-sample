# Module Contract: Catalog Logic

**Feature**: `002-library-book-catalog`

Pure TypeScript modules under `src/catalog/`. They have no React imports (except `useCatalog`)
and are the unit-test surface for validation, persistence, sorting and filtering. Types are defined
in [data-model.md](../data-model.md).

## `isbn.ts`

| Export | Signature | Behaviour |
|--------|-----------|-----------|
| `normalizeIsbn` | `(raw: string) => string` | Removes all spaces and hyphens; uppercases `x`. |
| `isValidIsbn` | `(raw: string) => boolean` | `true` iff the normalised value is a valid ISBN-10 (`^\d{9}[\dX]$`, weighted sum mod 11 = 0) or ISBN-13 (`^\d{13}$`, 1/3 weighted sum mod 10 = 0). |

Required cases: `978-0-13-468599-1` valid; `9780134685991` valid; `0-201-63361-2` valid;
`080442957x` valid (lower-case x); `9780134685992` invalid (check digit); `123` invalid; empty
invalid; `97801346859910` invalid (14 digits); `X201633612` invalid (X not last).

## `validation.ts`

| Export | Signature |
|--------|-----------|
| `validateBookInput` | `(values: BookFormValues, ctx: { books: readonly Book[]; editingId: string \| null; currentYear: number }) => ValidationResult` |
| `validateField` | `(field: BookField, values: BookFormValues, ctx) => string \| undefined` (used for live re-validation after a failed save) |

Behaviour and message text: data-model "BookFormValues" and research R-07. All invalid fields are
reported at once. Duplicate check ignores the book whose `id === editingId`.

## `catalog.ts`

| Export | Signature | Behaviour |
|--------|-----------|-----------|
| `sortBooks` | `(books: readonly Book[]) => Book[]` | New array; title via `Intl.Collator("en", {sensitivity: "base"})`, then author, then id. |
| `filterBooks` | `(books: readonly Book[], query: string) => Book[]` | Trimmed empty query → same books; otherwise title or author contains the query, case-insensitive. Preserves input order. |

## `storage.ts`

| Export | Signature | Behaviour |
|--------|-----------|-----------|
| `STORAGE_KEY` | `"library-catalog"` | |
| `loadCatalog` | `(storage?: Storage) => { state: "missing" } \| { state: "stored"; books: Book[] } \| { state: "unreadable" }` | Never throws. See data-model "Load states". |
| `saveCatalog` | `(books: readonly Book[], storage?: Storage) => void` | Writes `{version: 1, books}`. Never throws (errors swallowed). |
| `isBook` | `(value: unknown) => value is Book` | Shape and stored-value rules from data-model. |

`storage` defaults to `window.localStorage`; accessing it inside a `try` so a `SecurityError` maps
to `unreadable` / ignored write.

## `sampleBooks.ts`

`SAMPLE_BOOKS: readonly Book[]`: the six books in research R-11, ids `sample-1`…`sample-6`.

## `useCatalog.ts`

```ts
function useCatalog(): {
  books: readonly Book[];
  addBook(fields: BookFields): Book;      // returns the created book
  updateBook(id: string, fields: BookFields): void;
  removeBook(id: string): void;
};
```

- Initial state (lazy `useState` initialiser): `stored` → its books; `missing`/`unreadable` →
  `SAMPLE_BOOKS`.
- Each mutation computes the next array, sets state and calls `saveCatalog(next)` once.
- Unknown `id` in update/remove is a no-op.
