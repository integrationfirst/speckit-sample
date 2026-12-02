# Data Model: Find a Book on Open Library by Title or Author

**Feature**: `005-open-library-title-search` | **Plan**: [plan.md](./plan.md)

Nothing new is stored. `Book`, `BookFields`, `OpenLibraryDetails` and the version 2 storage
envelope from features 002–004 are **unchanged**. Everything below lives in memory while the add
form is open.

## SearchQuery

The text in the search field.

| Rule | Value |
|------|-------|
| Trimmed before every check and before sending | `text.trim()` |
| Minimum length to search | 3 characters (`SEARCH_MIN_LENGTH`) |
| Pause before sending | 400 ms after the last change (`SEARCH_DEBOUNCE_MS`) |
| Results requested | 10 (`SEARCH_LIMIT`) |
| Kept after a pick | yes (the field keeps its text) |

## SearchResult (`src/catalog/openLibrarySearch.ts`)

One Open Library work document narrowed for display and for filling the form (research R-03, R-04).
Shown only, never stored.

```ts
interface SearchResult {
  key: string;               // "/works/OL…W" or "result-{index}"; React key only
  title: string;             // trimmed, never empty (documents without a title are skipped)
  author: string;            // author_name joined ", "; "" when none
  firstPublishYear?: number; // integer 1–9999, absent otherwise
  isbn?: string;             // normalised; first valid ISBN-13, else first valid ISBN-10
  coverId?: number;          // cover_i, a safe integer ≥ 1
}
```

Optional fields are absent, never `undefined` (`exactOptionalPropertyTypes`).

### Source document → SearchResult

| Document field | Example | Result |
|----------------|---------|--------|
| `title` | `"Refactoring"` | `title: "Refactoring"` |
| `title` missing / `""` / not a string | — | document skipped |
| `author_name` | `["Martin Fowler", "Kent Beck"]` | `author: "Martin Fowler, Kent Beck"` |
| `author_name` missing | — | `author: ""` |
| `first_publish_year` | `1999` | `firstPublishYear: 1999` |
| `first_publish_year` `"1999"` / `0` / `1999.5` | — | absent |
| `isbn` | `["0201485672", "9780201485677"]` | `isbn: "9780201485677"` |
| `isbn` | `["0201485672"]` | `isbn: "0201485672"` |
| `isbn` | `["123", "9780201485678"]` (bad length / bad check digit) | absent |
| `cover_i` | `8091016` | `coverId: 8091016` |
| `cover_i` `-1` / `"8091016"` | — | absent |

## SearchOutcome (`searchOpenLibrary` result, never thrown)

```ts
type SearchOutcome =
  | { kind: "results"; results: SearchResult[] } // 1–10 results
  | { kind: "no-results" }                       // docs empty, or every doc skipped
  | { kind: "unreachable" }                      // network error, non-2xx, not JSON, no docs array
  | { kind: "timeout" }                          // no answer within LOOKUP_TIMEOUT_MS (10 s)
  | { kind: "cancelled" };                       // caller aborted; never shown
```

## FetchJsonOutcome (`fetchJson` in `src/catalog/openLibrary.ts`, research R-02)

```ts
type FetchJsonOutcome =
  | { kind: "ok"; body: unknown }
  | { kind: "unreachable" }
  | { kind: "timeout" }
  | { kind: "cancelled" };
```

`lookupIsbn` maps `timeout` → `unreachable` (003 behaviour unchanged).

## SearchState (`useOpenLibrarySearch`, research R-05)

```ts
type SearchStatus = "idle" | "searching" | "results" | "no-results" | "unreachable" | "timeout";
interface SearchState { status: SearchStatus; results: SearchResult[] } // results non-empty only in "results"
```

### Transitions

| From | Event | To | Side effects |
|------|-------|----|--------------|
| any | `setQuery(t)`, `t.trim().length < 3` | `idle`, no results | clear timer, abort in-flight |
| any | `setQuery(t)`, `t.trim().length ≥ 3` | unchanged | clear timer, abort in-flight, start 400 ms timer |
| any | timer fires | `searching`, no results | send one request for the trimmed text |
| `searching` | outcome `results` | `results` | — |
| `searching` | outcome `no-results` / `unreachable` / `timeout` | same name | — |
| `searching` | outcome `cancelled`, or answer from a non-current request | unchanged | ignored |
| `results` | `dismiss()` (after a pick) | `idle`, no results | query kept |
| any | unmount / panel closed | — | clear timer, abort in-flight |

### Status line text (`SEARCH_MESSAGES`)

| Status | Text |
|--------|------|
| `idle`, `searching` | `""` |
| `results` | `"1 result"` or `"{n} results"` |
| `no-results` | `"No books found on Open Library"` |
| `unreachable` | `"Couldn't reach Open Library."` |
| `timeout` | `"Open Library is taking too long to answer."` |

## Add-form state (changes to `BookFormDialog`, research R-06, R-07)

| State | Type | Set | Cleared |
|-------|------|-----|---------|
| `values.title`, `values.author` | string | on pick, from the result | — (user edits) |
| `values.isbn` | string | on pick: `result.isbn ?? ""` | — (user edits) |
| `values.year` | string | by the edition lookup after a pick (`applyEdition`) | — |
| `values.copies` | string | never by a pick | — |
| `lookedUp` (004) | `OpenLibraryDetails \| undefined` | by the edition lookup | on pick (before the new lookup), on ISBN edit |
| `isbnNotice` (new) | `string \| undefined` | on a pick with no ISBN | on ISBN edit, on any later pick |

No pick ever calls `onSave`; Save still runs `validateBookInput` with all existing rules
(including the duplicate-ISBN rule).
