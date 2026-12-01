# Data Model: Library Management — Book Catalog

**Feature**: `002-library-book-catalog` | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

All data lives in the browser. There is no backend. Types below are the TypeScript shapes the
implementation uses (in `src/catalog/types.ts`); rules reference the spec's requirements.

## Book

One title held by the library.

| Field | Type | Rules | Source |
|-------|------|-------|--------|
| `id` | `string` | Non-empty; unique in the catalog; assigned on add (`crypto.randomUUID()`), never edited. Sample books use `sample-1`…`sample-6`. | Key Entities, R-10 |
| `title` | `string` | Trimmed; non-empty. | FR-014 |
| `author` | `string` | Trimmed; non-empty. | FR-014 |
| `isbn` | `string` | Trimmed display form as entered. Its normalised form (spaces and hyphens removed, trailing `x` uppercased) is a valid ISBN-10 or ISBN-13 and is unique among all books. | FR-014, R-06 |
| `year` | `number \| null` | `null` when not known; otherwise an integer from 1000 to the current year. | FR-014, US1-AS5 |
| `copies` | `number` | Integer ≥ 1. | FR-014 |

```ts
type Book = {
  id: string;
  title: string;
  author: string;
  isbn: string;
  year: number | null;
  copies: number;
};
```

## BookFormValues (form input, not stored)

What the add/edit form holds while the staff member types: every field is the raw string from its
input. `validateBookInput` turns it into book fields or per-field errors (R-07).

```ts
type BookFormValues = { title: string; author: string; isbn: string; year: string; copies: string };
type BookFields = Omit<Book, "id">;
type BookField = keyof BookFormValues;
type ValidationResult =
  | { ok: true; value: BookFields }
  | { ok: false; errors: Partial<Record<BookField, string>> };
```

| Field | Valid when (after trimming) | Parsed as |
|-------|-----------------------------|-----------|
| title | length > 0 | trimmed string |
| author | length > 0 | trimmed string |
| isbn | normalised form passes the ISBN-10 or ISBN-13 check digit, and no *other* book has the same normalised ISBN | trimmed string |
| year | empty, or matches `^[1-9]\d{3}$` (so 1000 or later) and ≤ current year | `null` or integer |
| copies | matches `^\d+$` and integer ≥ 1 | integer |

Error precedence for ISBN: missing or invalid → "Enter a valid ISBN-10 or ISBN-13."; otherwise
duplicate → "A book with this ISBN already exists." Full message text is in research R-07.

## Catalog

The ordered collection of books in memory: `Book[]`. Display order is not stored; it is computed
by `sortBooks` (title, case-insensitive; then author; then id) at render time (FR-003).

### Stored form

`localStorage["library-catalog"]`:

```json
{ "version": 1, "books": [ { "id": "sample-1", "title": "Clean Code", "author": "Robert C. Martin", "isbn": "978-0-13-235088-4", "year": 2008, "copies": 3 } ] }
```

### Load states

```text
                 ┌─────────────── read key "library-catalog" ───────────────┐
                 │                                                          │
          key absent                     valid envelope              anything else
              │                    (version 1, every book valid,     (bad JSON, wrong shape,
              ▼                         ids unique)                   version ≠ 1, any bad book,
         "missing"                           │                        storage throws)
   show sample books                         ▼                                │
   (FR-006)                              "stored"                             ▼
                                show stored books, even [] →            "unreadable"
                                empty state (FR-007)               show sample books (FR-008)
```

In every state, the first successful add, edit or remove writes the full current catalog to
storage (FR-005), after which the state is "stored". A failed write is ignored and the in-memory
catalog keeps working for the visit.

A stored book is valid when it has exactly the `Book` field types above and passes the same rules
(non-empty trimmed title/author, valid ISBN, year `null` or 4-digit integer, copies integer ≥ 1).
The "not later than the current year" and ISBN uniqueness rules are not re-checked on load, so a
catalog saved on 31 December stays readable on 1 January in another time zone; uniqueness is
already guaranteed by the form. Duplicate `id`s make the catalog unreadable.

## Operations

| Operation | Input | Effect | Precondition |
|-----------|-------|--------|--------------|
| `addBook` | `BookFields` | Appends `{id: randomUUID(), ...fields}`; persists | Fields passed validation |
| `updateBook` | `id`, `BookFields` | Replaces the fields of the book with that id; persists | Book exists; fields passed validation with `editingId = id` |
| `removeBook` | `id` | Removes that book; persists | Book exists; staff member confirmed |

## View state (CatalogPage, not stored)

| State | Type | Notes |
|-------|------|-------|
| `query` | `string` | Search text; filter uses its trimmed value (empty → all books). |
| `dialog` | `null \| {kind: "add"} \| {kind: "edit"; bookId} \| {kind: "remove"; bookId}` | At most one dialog open at a time (edge case "one form at a time"). |
| `announcement` | `string` | Text of the polite status message after add or remove (R-05). |

Derived per render: `visibleBooks = filterBooks(sortBooks(books), query)`. Message shown in the
list area:

| `books.length` | `visibleBooks.length` | Shown |
|----------------|-----------------------|-------|
| 0 | 0 | Empty-catalog message "The catalog has no books yet." (FR-004) |
| > 0 | 0 | "No books match “<query>”." in a `role="status"` region (FR-010) |
| > 0 | > 0 | The list |
