# Data Model: Show the Cover and Extra Book Details

**Feature**: `004-book-cover-details` | **Plan**: [plan.md](./plan.md)

Extends [002 data-model](../002-library-book-catalog/data-model.md) (Book, storage envelope, load
states) and [003 data-model](../003-isbn-open-library-lookup/data-model.md) (Open Library response,
LookupOutcome).

## Open Library response (external, read-only): fields added by this feature

Same record as 003 (`["ISBN:{isbn}"]` of the `jscmd=data` answer). Parsed from `unknown`
([research R-02](./research.md#r-02-mapping-a-record-to-stored-details)).

| Field | Type (when present) | Use |
|-------|---------------------|-----|
| `.subtitle` | string | Subtitle |
| `.publishers[]` | `{ name: string }` | Publisher names, in order |
| `.publish_date` | string | Publish date as text (003 already reads a year from it) |
| `.number_of_pages` | number | Pages |
| `.subjects[]` | `{ name: string, url: string }` | First 5 subject names, in order |
| `.cover` | `{ small?: string, medium?: string, large?: string }` | Cover id parsed from the URL |
| `.key` | string, `/books/OL…M` | Open Library page address |

## OpenLibraryDetails (new)

Optional extra details kept with a looked-up book. Every property is optional; an object with no
properties is never produced or stored (it is `undefined` instead).

| Field | Type | Rule (when present) | Source |
|-------|------|---------------------|--------|
| `subtitle` | string | non-blank | `subtitle` trimmed |
| `publisher` | string | non-blank | `publishers[].name` trimmed, non-empty, joined `", "` |
| `publishDate` | string | non-blank | `publish_date` trimmed (e.g. `"July 2008"`) |
| `pages` | number | safe integer ≥ 1 | `number_of_pages` |
| `subjects` | string[] | 1–5 items, each non-blank | `subjects[].name` trimmed, non-empty, first 5 |
| `coverId` | number | safe integer ≥ 1 | id in the first `cover.medium`/`small`/`large` URL matching `^https://covers\.openlibrary\.org/b/id/(\d+)-[SML]\.jpg$` |
| `url` | string | matches `^https://openlibrary\.org/books/OL\d+M$` | `https://openlibrary.org` + `key` (key must match `^/books/OL\d+M$`) |

Derived, never stored: `coverUrl(coverId, "S" | "M")` =
`https://covers.openlibrary.org/b/id/{coverId}-{S|M}.jpg?default=false`.

## Book (changed)

```text
BookFields   = { title, author, isbn, year: number | null, copies }      // editable core, unchanged rules
Book         = BookFields & { id: string, openLibrary?: OpenLibraryDetails }
```

- `openLibrary` present ⇔ the book was saved from a successful lookup whose record yielded at least
  one detail. Books entered by hand, sample books and every version 1 book have no `openLibrary`.
- `openLibrary` is read-only in this story: the edit form neither shows nor changes it, and
  `updateBook(id, fields)` writes `{ ...existing, ...fields }`, keeping it (FR-003).

## Add-form lookup state (changed, local to `BookFormDialog` in add mode)

```text
lookedUp: OpenLibraryDetails | undefined
  lookup found ─────────────▶ outcome.openLibrary
  any edit to the ISBN field ▶ undefined          (FR-002)
  Save (valid) ─────────────▶ onSave(fields, lookedUp)
```

## LookupOutcome (changed)

```text
{ kind: "found", details: LookupDetails, openLibrary: OpenLibraryDetails | undefined }
{ kind: "not-found" } | { kind: "unreachable" } | { kind: "cancelled" }      // unchanged
```

`LookupDetails` (title/author/year form strings) and `LookupStatus` are unchanged.

## Stored form (changed): `localStorage["library-catalog"]`

```text
version 1 (read only):  { "version": 1, "books": [ { id, title, author, isbn, year, copies } … ] }
version 2 (read/write): { "version": 2, "books": [ { id, title, author, isbn, year, copies,
                                                     openLibrary?: { subtitle?, publisher?, publishDate?,
                                                                     pages?, subjects?, coverId?, url? } } … ] }
```

- Core book rules are unchanged from 002 (current-year and ISBN-uniqueness rules not re-checked;
  ids unique).
- Version 1: unknown properties on a book are dropped; `openLibrary` is never read from a v1 book.
- Version 2: `openLibrary`, if present, must be a plain object whose present properties satisfy the
  OpenLibraryDetails rules above; unknown properties are dropped; an empty object is read as absent.
- Images are never stored; only `coverId`.

## Load states (changed)

| Stored value | Result |
|--------------|--------|
| key missing | `missing` → sample books (unchanged) |
| valid version 1 | `stored` (books without `openLibrary`); nothing is written on load |
| valid version 2 | `stored` |
| any other version, bad JSON, bad book, bad `openLibrary` | `unreadable` → sample books (unchanged rule) |

Every save (`commit`) writes version 2. So a v1 catalog becomes v2 at its first add, edit or remove
(FR-010) and stays v1 if never changed (edge case).

## View state (changed, `CatalogPage`)

```text
DialogState = null | add | edit(bookId) | remove(bookId) | details(bookId)      // + details
BookButtonKind = "details" | "edit" | "remove"                                   // + details
details(bookId) ──Close / Escape──▶ null, focus → that book's Details button (FR-011)
```

Opening or closing the details view never changes the catalog.

## Cover display state (local to each `BookCover`)

```text
no coverId ─────────────────────────▶ placeholder
coverId ──▶ image ──error event──▶ placeholder        (per instance; reset when coverId changes)
```
