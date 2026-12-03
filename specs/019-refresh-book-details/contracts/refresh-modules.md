# Module Contract: Refresh an Existing Book

**Feature**: `specs/019-refresh-book-details`. Only changed signatures are listed; everything else in
`src/catalog/` and `src/features/catalog/` is unchanged.

## `src/catalog/useCatalog.ts`

```ts
/**
 * Replaces the editable core of book `id`.
 * openLibrary omitted/undefined → keep the stored extras (unchanged behaviour, FR-010)
 * openLibrary object            → replace the stored extras as a whole (FR-006)
 * openLibrary null              → remove the extras property (record had none)
 * Unknown id → no change and no write.
 */
updateBook(id: string, fields: BookFields, openLibrary?: OpenLibraryDetails | null): void
```

Stored result is always a version 2 envelope; `openLibrary` is never written as `undefined` or `{}`.

## `src/features/catalog/BookFormDialog.tsx`

```ts
interface BookFormDialogProps {
  book?: Book | undefined;
  books: readonly Book[];
  /**
   * Add:  openLibrary = extras of the last lookup, or omitted (never null).
   * Edit: omitted = keep; object = replace; null = remove (data-model.md "Extras update").
   */
  onSave: (fields: BookFields, openLibrary?: OpenLibraryDetails | null) => void;
  onCancel: () => void;
}
```

- The ISBN field shows `IsbnLookupButton` + `IsbnLookupStatus` in both modes.
- `OpenLibrarySearch` renders in add mode only.
- Internal state `lookedUp: { openLibrary: OpenLibraryDetails | undefined } | null`.

## `src/features/catalog/CatalogPage.tsx`

Edit handler forwards the extras argument unchanged:

```ts
onSave={(fields, openLibrary) => {
  updateBook(editingBook.id, fields, openLibrary);
  closeDialog({ kind: "edit", bookId: editingBook.id });
}}
```

The add handler is unchanged (add mode never passes `null`; the type widens to accept it, and it is
treated as "no extras").

## Unchanged and relied upon

- `useIsbnLookup()` (`status`, `start`, `cancel`), `LOOKUP_MESSAGES`, `lookupIsbn`, `LOOKUP_TIMEOUT_MS`.
- `IsbnLookupButton`, `IsbnLookupStatus`.
- `validateBookInput(values, { books, editingId, currentYear })`.
- `saveCatalog` / `loadCatalog` / `isOpenLibraryDetails` (version 2).

## Test helpers (unchanged, reused)

- `tests/e2e/helpers/openLibrary.ts`: `mockOpenLibrary`, `fulfillJson`, `fixture("full-details" | "clean-code" | "sparse" | "not-found")`.
- `tests/e2e/helpers/covers.ts`: `mockCovers(page, "image")`, `expectNoBrokenImages`.
- `tests/e2e/helpers/catalog.ts`: `seedCatalogV2`, axe helper.
