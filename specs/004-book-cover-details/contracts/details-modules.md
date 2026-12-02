# Module Contract: Covers and Extra Details

**Feature**: `004-book-cover-details` | **Plan**: [../plan.md](../plan.md)

Signatures are the contract; bodies belong to implementation. Types are defined in
[data-model.md](../data-model.md).

## `src/catalog/types.ts` (changed)

```ts
export interface BookFields { title: string; author: string; isbn: string; year: number | null; copies: number }
export interface OpenLibraryDetails {
  subtitle?: string; publisher?: string; publishDate?: string; pages?: number;
  subjects?: string[]; coverId?: number; url?: string;
}
export interface Book extends BookFields { id: string; openLibrary?: OpenLibraryDetails }
```

`ValidationResult` keeps returning `BookFields` (unchanged meaning).

## `src/catalog/openLibrary.ts` (changed)

```ts
export const COVERS_ORIGIN = "https://covers.openlibrary.org";
export function toOpenLibraryDetails(entry: unknown): OpenLibraryDetails | undefined;   // new, total
export function coverUrl(coverId: number, size: "S" | "M"): string;                     // new
export type LookupOutcome =
  | { kind: "found"; details: LookupDetails; openLibrary: OpenLibraryDetails | undefined } // changed
  | { kind: "not-found" } | { kind: "unreachable" } | { kind: "cancelled" };
```

`lookupIsbn`, `lookupUrl`, `firstYear`, `toLookupDetails` keep their behaviour; `classify` also
calls `toOpenLibraryDetails` for a found record.

## `src/catalog/useIsbnLookup.ts` (changed)

```ts
start: (isbn: string, onFound: (details: LookupDetails, openLibrary: OpenLibraryDetails | undefined) => void) => void;
```

Status transitions unchanged.

## `src/catalog/storage.ts` (changed)

```ts
export function isOpenLibraryDetails(value: unknown): value is OpenLibraryDetails;  // new; rejects bad url/coverId
export function loadCatalog(storage?: Storage): LoadResult;   // accepts version 1 and 2
export function saveCatalog(books: readonly Book[], storage?: Storage): void;  // always writes version 2
```

`isBook` keeps validating the core fields. `LoadResult` is unchanged.

## `src/catalog/useCatalog.ts` (changed)

```ts
addBook(fields: BookFields, openLibrary?: OpenLibraryDetails): Book;  // stores openLibrary when given
updateBook(id: string, fields: BookFields): void;                     // { ...existing, ...fields }, keeps openLibrary
removeBook(id: string): void;                                         // unchanged
```

## `src/features/catalog/BookFormDialog.tsx` (changed)

```ts
onSave: (fields: BookFields, openLibrary?: OpenLibraryDetails) => void;
```

Add mode passes the extras from the last successful lookup unless the ISBN was edited after it.
Edit mode never passes the second argument.

## New components (`src/features/catalog/`)

```ts
BookCover(props: { coverId: number | undefined; title: string; size: "small" | "medium" }): JSX.Element
OpenLibraryCredit(): JSX.Element
BookDetailsDialog(props: { book: Book; onClose: () => void }): JSX.Element
```

## Changed components

- `BookListItem`: renders `BookCover size="small"` and a **Details** button; `BookItemActions` gains
  `onDetails(bookId)`; `BookButtonKind` gains `"details"`.
- `BookList`: renders `OpenLibraryCredit` when any shown book has `openLibrary?.coverId`.
- `CatalogPage`: `DialogState` gains `details`; renders `BookDetailsDialog`; close returns focus to
  the `details` button; `handleAdd(fields, openLibrary)`.

## Test helpers (changed / new)

- `tests/e2e/helpers/covers.ts` (new): `mockCovers(page, mode: "image" | "fail"): Promise<{ calls(): number }>`
  routes `https://covers.openlibrary.org/**`; `"image"` fulfils with an in-memory PNG, `"fail"` aborts.
  `expectNoBrokenImages(page)` asserts every `img` is complete with `naturalWidth > 0`.
- `tests/e2e/helpers/catalog.ts`: `SeedBook` gains optional `openLibrary`; new
  `seedCatalogV2(page, books)`; `readStored(page)` returns the parsed stored envelope.
- `tests/e2e/helpers/openLibrary.ts`: `FixtureName` gains `"full-details"`.
- `tests/fixtures/open-library/full-details.json` (new): `ISBN:9780132350884` with subtitle, two
  publishers, `publish_date: "July 2008"`, `number_of_pages`, 7 subjects, `cover` URLs and `key`.
