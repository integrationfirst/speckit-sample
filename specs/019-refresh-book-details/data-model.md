# Data Model: Refresh an Existing Book from Open Library

**Feature**: `specs/019-refresh-book-details` | **Date**: 2026-12-03

No stored shape changes. `Book`, `BookFields`, `OpenLibraryDetails` and the version 2 storage
envelope are as defined in `specs/004-book-cover-details/data-model.md`; `LookupDetails`,
`LookupOutcome` and `LookupStatus` as in `specs/003-isbn-open-library-lookup/data-model.md`.
This feature changes only transient form state and the meaning of one function argument.

## Book (existing, unchanged shape)

| Field | Type | Notes for this feature |
|-------|------|------------------------|
| `id` | string | Never changed by an edit. |
| `title`, `author` | string | Replaced by the looked-up values on Save (FR-003, FR-006); required rules apply. |
| `isbn` | string | Never changed by a lookup; kept exactly as typed (FR-005). |
| `year` | number \| null | Replaced by the looked-up year, or `null` when the record has none. |
| `copies` | number | Never changed by a lookup (FR-005). |
| `openLibrary?` | OpenLibraryDetails | Kept, replaced as a whole, or removed on Save; see "Extras update". |

## Edit-form lookup state (changed, transient)

Held in `BookFormDialog`; discarded on Cancel, Escape or unmount.

| State | Type | Set by | Cleared by |
|-------|------|--------|------------|
| `values` | BookFormValues | prefill from `book`; typing; a successful lookup (title, author, year) | — |
| `lookedUp` | `LookedUp \| null` | a successful lookup (`found`) | editing the ISBN; a search pick (add mode only) |
| `lookup.status` | LookupStatus | `useIsbnLookup` | editing the ISBN (`cancel()`) |

```text
LookedUp = { openLibrary: OpenLibraryDetails | undefined }
           // undefined: the record had none of the extras
```

Rules:

- A `not-found`, `unreachable`, timeout, invalid-ISBN or cancelled attempt never changes `values` or
  `lookedUp` (FR-008, edge case "Failed lookup after an earlier successful one").
- Editing the ISBN sets `lookedUp = null` (FR-009) but keeps any already-filled title, author and year.
- Only one lookup runs at a time; a repeat press while loading is ignored (FR-002).

## Extras update (changed meaning of the save argument)

`onSave(fields, openLibrary?)` in edit mode and `updateBook(id, fields, openLibrary?)`:

| Form state at Save | Argument | Stored `book.openLibrary` after Save |
|--------------------|----------|--------------------------------------|
| `lookedUp === null` (no lookup, or ISBN changed since) | omitted / `undefined` | unchanged (FR-009, FR-010) |
| `lookedUp.openLibrary` is an object | that object | replaced as a whole (FR-004, FR-006) |
| `lookedUp.openLibrary === undefined` | `null` | property removed (edge case "Book already has extra details") |

Add mode is unchanged: it passes `lookedUp?.openLibrary` and never `null`.

Invariants (from feature 004, still enforced):

- `openLibrary` is never stored as `{}` or `undefined`; absent means "no extras".
- `id`, `isbn` and `copies` of the stored book equal the validated form values; a lookup cannot
  change `isbn` or `copies`.

## State transitions (one edit session)

```text
open edit form ──► idle ──Look up──► loading ──found──► filled (lookedUp set, fields replaced)
                    ▲                  │   └─not-found / unreachable / timeout──► message (nothing changed)
                    │                  └─ISBN edited / form closed──► idle (answer ignored)
                    └──ISBN edited────── filled (lookedUp cleared)

Save   ──valid──► updateBook(id, fields, extras per table) ──► stored (version 2), dialog closes
       └─invalid──► errors shown, nothing stored
Cancel ──► nothing stored, dialog closes
```
