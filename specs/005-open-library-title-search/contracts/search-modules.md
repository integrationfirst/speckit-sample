# Module Contract: Open Library Title/Author Search

**Feature**: `005-open-library-title-search` | **Plan**: [../plan.md](../plan.md)

Signatures are the contract; bodies belong to implementation. Types are defined in
[data-model.md](../data-model.md).

## External interface: Open Library Search API (consumed)

```text
GET https://openlibrary.org/search.json?q={trimmed text}&fields=key,title,author_name,first_publish_year,isbn,cover_i&limit=10
Accept: application/json
```

Relevant answer shape (anything else is ignored; every field may be missing or wrongly typed):

```json
{
  "numFound": 2,
  "docs": [
    {
      "key": "/works/OL1234W",
      "title": "Refactoring",
      "author_name": ["Martin Fowler", "Kent Beck"],
      "first_publish_year": 1999,
      "isbn": ["0201485672", "9780201485677"],
      "cover_i": 8091016
    }
  ]
}
```

Covers: `https://covers.openlibrary.org/b/id/{cover_i}-S.jpg?default=false` (existing `coverUrl`).

## `src/catalog/isbn.ts` (changed)

```ts
export function isValidIsbn10(normalized: string): boolean; // now exported, unchanged
export function isValidIsbn13(normalized: string): boolean; // now exported, unchanged
```

## `src/catalog/openLibrary.ts` (changed)

```ts
export type FetchJsonOutcome =
  | { kind: "ok"; body: unknown } | { kind: "unreachable" } | { kind: "timeout" } | { kind: "cancelled" };

/** Never rejects. Non-2xx or non-JSON → unreachable (research R-02). */
export function fetchJson(
  url: string,
  options?: { signal?: AbortSignal; fetchFn?: typeof fetch; timeoutMs?: number },
): Promise<FetchJsonOutcome>;
```

`lookupIsbn` is reimplemented on `fetchJson` (`timeout` → `unreachable`); its signature,
`LookupOutcome` and every existing test stay unchanged.

## `src/catalog/openLibrarySearch.ts` (new)

```ts
export const SEARCH_MIN_LENGTH = 3;
export const SEARCH_DEBOUNCE_MS = 400;
export const SEARCH_LIMIT = 10;

export interface SearchResult { /* data-model.md */ }
export type SearchOutcome = /* data-model.md */;

export function searchUrl(trimmedQuery: string): string;
export function pickIsbn(isbns: unknown): string | undefined;                  // research R-04
export function toSearchResult(doc: unknown, index: number): SearchResult | null; // research R-03
export function parseSearchBody(body: unknown): SearchOutcome;                 // never "timeout"/"cancelled"

/** Never rejects. `query` is trimmed by the caller. Timeout = LOOKUP_TIMEOUT_MS. */
export function searchOpenLibrary(
  query: string,
  options?: { signal?: AbortSignal; fetchFn?: typeof fetch; timeoutMs?: number },
): Promise<SearchOutcome>;
```

## `src/catalog/useOpenLibrarySearch.ts` (new)

```ts
export type SearchStatus = "idle" | "searching" | "results" | "no-results" | "unreachable" | "timeout";

export const SEARCH_MESSAGES: {
  readonly noResults: "No books found on Open Library";
  readonly unreachable: "Couldn't reach Open Library.";
  readonly timeout: "Open Library is taking too long to answer.";
  readonly count: (n: number) => string; // "1 result" | "{n} results"
};

export function useOpenLibrarySearch(): {
  status: SearchStatus;
  results: readonly SearchResult[];
  setQuery: (text: string) => void; // call on every change; debounces and gates (research R-05)
  dismiss: () => void;              // hide results/messages, keep query
};
```

## `src/catalog/useIsbnLookup.ts`

Unchanged.

## `src/features/catalog/BookCover.tsx` (changed)

```ts
interface BookCoverProps { coverId: number | undefined; title: string; size: "small" | "medium"; decorative?: boolean }
// decorative → <img alt="">; placeholder unchanged (already aria-hidden)
```

## `src/features/catalog/IsbnLookup.tsx` (changed)

```ts
interface IsbnLookupStatusProps { status: LookupStatus; onRetry: () => void; notice?: string | undefined }
// notice is shown in the same role="status" paragraph when status === "idle"
```

## `src/features/catalog/OpenLibrarySearch.tsx` (new)

```ts
interface OpenLibrarySearchProps { onPick: (result: SearchResult) => void }
export function OpenLibrarySearch(props: OpenLibrarySearchProps): JSX.Element;
// Disclosure button + panel; owns useOpenLibrarySearch; calls dismiss() after onPick.
```

## `src/features/catalog/SearchResultList.tsx` (new)

```ts
interface SearchResultListProps { results: readonly SearchResult[]; onPick: (result: SearchResult) => void }
export function SearchResultList(props: SearchResultListProps): JSX.Element;
```

## `src/features/catalog/BookFormDialog.tsx` (changed)

Props unchanged. Add mode renders `<OpenLibrarySearch onPick={applyPick} />` before the Title
field and passes `notice={isbnNotice}` to `IsbnLookupStatus`. Behaviour of `applyPick` /
`applyEdition`: research R-06. Edit mode renders no search.

## Test helpers

- `tests/e2e/helpers/openLibrary.ts` (changed): `FixtureName` gains `"search-refactoring"`,
  `"search-empty"`, `"refactoring"`.
- New e2e helper `mockOpenLibraryRoutes(page, { search?, books? })` in the same file: routes by
  path (`/search.json`, `/api/books`), counts search requests separately
  (`searchCalls()`), aborts every other Open Library request. Handlers may fulfil, abort, or never
  answer (timeout test).
- `tests/fixtures/open-library/` (new): `search-refactoring.json`, `search-empty.json`,
  `refactoring.json` (research R-11).
