# Research: Refresh an Existing Book from Open Library

**Feature**: `specs/019-refresh-book-details` (GitHub story #19, epic #15) | **Date**: 2026-12-03

The Technical Context had no open questions: the stack, the lookup (feature 003), the extras and
their storage (feature 004) and the edit form (feature 002) already exist. The decisions below cover
how the existing pieces are reused for the edit form.

## R-01 Where the lookup lives in the edit form

- **Decision**: Reuse `IsbnLookupButton` and `IsbnLookupStatus` inside `BookFormDialog` for both
  modes: the `withLookup` flag becomes `name === "isbn"` (no longer `isAdd && …`). `runLookup`,
  `applyLookup`, `useIsbnLookup`, the ISBN-change cancel and the Try-again focus handling are shared
  unchanged. **Search Open Library** (feature 005) stays add-only.
- **Rationale**: FR-001/FR-002 ask for the same behaviour, messages, time limit, retry and stale-answer
  protection as the add form. One code path guarantees that and keeps the add form unchanged (SC-006).
- **Alternatives considered**: a separate `EditLookup` component (duplicates state and focus logic);
  a "Refresh" action on the list item that saves immediately (contradicts FR-006 "nothing is saved
  until Save" and FR-007 Cancel).

## R-02 How "keep", "replace" and "remove" extras reach the catalog

- **Decision**: The form keeps the last successful lookup as `lookedUp: LookedUp | null`, where
  `LookedUp = { openLibrary: OpenLibraryDetails | undefined }` (`undefined` = the record had none of
  the extras). On Save:
  - add mode passes `lookedUp?.openLibrary` (unchanged behaviour);
  - edit mode passes `undefined` when `lookedUp === null` (no lookup, or ISBN changed since → keep the
    stored extras, FR-009/FR-010), the details when present (replace, FR-006), and `null` when the
    lookup succeeded but the record had no extras (remove, edge case "Extra fields that the new record
    lacks are removed").
- `useCatalog.updateBook(id, fields, openLibrary?: OpenLibraryDetails | null)`: omitted → keep the
  book's `openLibrary` (today's behaviour, FR-010); object → replace it as a whole; `null` → delete
  the property (never stored as `undefined` or `{}`, per 004 data model).
- **Rationale**: the existing `OpenLibraryDetails | undefined` cannot tell "no lookup" from "lookup
  found nothing extra". A wholesale replace matches the spec assumption "does not merge … field by
  field". `null` is the smallest change to the existing `onSave` / `updateBook` signatures and keeps
  every current caller valid.
- **Alternatives considered**: always passing extras in edit mode (would wipe extras on a plain edit,
  breaks FR-010); a discriminated `{ kind: "keep" | "replace" | "remove" }` argument (clearer but
  touches every caller and test for one extra state); merging field by field (contradicts the spec).

## R-03 Failed lookup after a successful one

- **Decision**: No change. `useIsbnLookup` calls `onFound` only for `found`; `not-found`,
  `unreachable` and the invalid-ISBN path never touch `lookedUp` or the field values, so the earlier
  lookup's values and extras stay and are saved.
- **Rationale**: matches the edge case "Failed lookup after an earlier successful one" and FR-008
  ("keep every field as it was").

## R-04 Cancel and closing during a lookup

- **Decision**: No change. The form holds all changes in local state until Save; Cancel/Escape calls
  `onCancel` only. Unmounting aborts the in-flight request (`useIsbnLookup` cleanup), so a late answer
  can neither change fields nor the catalog.
- **Rationale**: FR-007 and the edge case "Form closed … during a lookup" are satisfied by the
  existing architecture; tests prove it rather than code adding it.

## R-05 Validation and the duplicate-ISBN rule

- **Decision**: No change. `validateBookInput` with `editingId: book.id` already ignores the book's
  own ISBN (feature 002 US4-AS3) and blocks another book's ISBN (US4-AS4). A lookup with no authors
  leaves Author empty and the existing "required" rule blocks Save.
- **Rationale**: FR-006 requires every existing rule to apply; reusing `validateBookInput` guarantees it.

## R-06 Storage format

- **Decision**: No change. Version 2 envelope from feature 004; `isOpenLibraryDetails` already
  validates refreshed extras on load. A refreshed sample book is written like any edited book.
- **Rationale**: spec assumption "no new storage format is needed".

## R-07 Test doubles

- **Decision**: Unit/component tests inject `fetch` responses built from the existing fixtures
  (`full-details.json` for ISBN 9780132350884 with cover, subtitle, publishers, subjects;
  `clean-code.json` for a record with fewer extras; `sparse.json` for a record without extras;
  `not-found.json`). E2E tests use `mockOpenLibrary` + `fulfillJson(fixture(...))`, `mockCovers(page,
  "image")` and `page.clock` for the 10-second timeout, exactly as `catalog-lookup.spec.ts` and
  `catalog-details.spec.ts` do. No new fixture is needed: the sample "Clean Code" ISBN
  `978-0-13-235088-4` normalises to the `full-details.json` key.
- **Rationale**: FR-013 forbids real network and real covers; reusing fixtures keeps the test data
  consistent with features 003/004.
- **Alternatives considered**: a new "clean-code-refresh" fixture (duplicate of `full-details.json`).

## R-08 Accessibility and layout

- **Decision**: No new markup. The edit form gets the same button (aria-disabled while loading, never
  `disabled`, so focus stays), the same always-mounted `role="status"` line and the same wrapping
  layout already verified at 320 px on the add form. E2E adds an axe scan of the edit form with a
  lookup result showing and with the unreachable error showing, a keyboard-only flow, and a 320 px
  no-horizontal-scroll check.
- **Rationale**: FR-012 and Principle IV; reusing verified components limits the risk to wiring.

## R-09 Dependencies

- **Decision**: No new runtime or dev dependency.
