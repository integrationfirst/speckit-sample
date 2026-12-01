# Data Model: Look Up a Book by ISBN on Open Library

**Feature**: `003-isbn-open-library-lookup` | **Plan**: [plan.md](./plan.md)

Nothing is persisted by this feature. `Book`, `BookFormValues` and the `library-catalog` storage
envelope are unchanged from [002 data-model](../002-library-book-catalog/data-model.md).

## Open Library response (external, read-only)

Response of `GET /api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data` (research R-01). Parsed from
`unknown`; only the fields below are read.

| Field | Type (when present) | Use |
|-------|---------------------|-----|
| `["ISBN:{isbn}"]` | object | Record for the ISBN; key absent → not found |
| `.title` | string | Title |
| `.authors[]` | `{ name: string, url: string }` | `name`s, in order |
| `.publish_date` | string (free text, e.g. "2008", "July 2008") | First 4-digit year |

## LookupDetails

Form-ready strings produced from one record (research R-02).

| Field | Type | Rule |
|-------|------|------|
| `title` | string | `entry.title` trimmed, else `""` |
| `author` | string | non-empty `authors[].name` joined with `", "`, else `""` |
| `year` | string | first `/(?<!\d)\d{4}(?!\d)/` match in `publish_date`, else `""`; not range-checked |

Applying it to the form replaces `values.title`, `values.author`, `values.year`; `values.isbn` and
`values.copies` are never touched (FR-005, FR-006).

## LookupOutcome

Result of `lookupIsbn` (research R-04). Never thrown.

```text
{ kind: "found", details: LookupDetails }
{ kind: "not-found" }
{ kind: "unreachable" }   // network error, non-2xx, unreadable body, unusable record, 10 s timeout
{ kind: "cancelled" }     // caller aborted (form closed, ISBN changed) — ignore silently
```

## LookupStatus (UI state, owned by `useIsbnLookup`)

```text
idle ──start(valid isbn)──▶ loading
loading ──found──────────▶ filled        (onFound applies details)
loading ──not-found──────▶ not-found
loading ──unreachable────▶ unreachable
loading ──cancel()/unmount▶ idle         (request aborted, nothing applied)
filled | not-found | unreachable ──start()──▶ loading   (previous message cleared)
unreachable ──Try again──▶ loading       (same as start with the current ISBN)
any ──cancel() (ISBN edited)──▶ idle     (message cleared)
```

- `start()` while `loading` is a no-op (FR-011, edge case "Repeated presses").
- An invalid ISBN never reaches `start()`; the form shows the ISBN field error instead and resets
  the status to `idle` (research R-06).

| Status | Live-region text | Try again shown |
|--------|------------------|-----------------|
| `idle` | *(empty)* | no |
| `loading` | `Looking up…` | no |
| `filled` | `Details filled in from Open Library` | no |
| `not-found` | `No book found for this ISBN on Open Library. You can enter the details yourself.` | no |
| `unreachable` | `Couldn't reach Open Library.` | yes |
