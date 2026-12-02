# Research: Show the Cover and Extra Book Details

**Feature**: `004-book-cover-details` | **Plan**: [plan.md](./plan.md)

All Technical Context items were resolved from the existing code (features 002 and 003), the
recorded Open Library answers in `tests/fixtures/open-library/`, and Open Library's public Books
and Covers API behaviour. No item is left as NEEDS CLARIFICATION.

## R-01 Source of the extra details: the same `jscmd=data` response

- **Decision**: Read the extra details from the record that the 003 lookup already fetches
  (`/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data`). No second request.
- **Rationale**: That response already carries `subtitle`, `publishers[].name`, `publish_date`,
  `number_of_pages`, `subjects[].name`, `cover.{small,medium,large}` and `key`. One request per
  lookup stays true (003 R-01); the timeout, cancellation and error handling are reused as-is.
- **Alternatives considered**: `jscmd=details` (different, older shape; would change every 003
  fixture); a separate `/books/{olid}.json` request (extra round trip, extra failure mode).

## R-02 Mapping a record to stored details

- **Decision**: A new total function `toOpenLibraryDetails(entry: unknown)` narrows the record:

  | Stored field | Source | Rule |
  |--------------|--------|------|
  | `subtitle` | `subtitle` | string, trimmed, kept if non-empty |
  | `publisher` | `publishers[].name` | non-empty trimmed names, in order, joined `", "`; kept if any |
  | `publishDate` | `publish_date` | string, trimmed, kept if non-empty; otherwise exactly as given |
  | `pages` | `number_of_pages` | kept if a safe integer ≥ 1 |
  | `subjects` | `subjects[].name` | non-empty trimmed names, in order, first 5; kept if any |
  | `coverId` | `cover.medium` → `cover.small` → `cover.large` | first URL matching `^https://covers\.openlibrary\.org/b/id/(\d+)-[SML]\.jpg$`; the captured id, if a safe integer ≥ 1 |
  | `url` | `key` | kept if it matches `^/books/OL\d+M$`; stored as `https://openlibrary.org` + key |

  Missing or wrongly typed values are left out (absent property, never `""`/`null`). If nothing is
  kept, the result is `undefined`.
- **Rationale**: Mirrors 003 R-02 (parse from `unknown`, never throw). Strict patterns for the two
  URL-derived fields mean only Open Library addresses can ever reach `href`/`src`.
- **Alternatives considered**: Storing `entry.url` as given (FR assumption says "formed from the
  record's own page key"; also an unvalidated URL into `href`); storing cover URLs (larger, and
  sizes are chosen by the view, not the record).

## R-03 Cover reference: numeric cover id, URLs built at render time

- **Decision**: Store `coverId: number`. Build image addresses with
  `coverUrl(id, "S" | "M") = https://covers.openlibrary.org/b/id/{id}-{size}.jpg?default=false`.
  List uses `S`, details view uses `M`.
- **Rationale**: Smallest stored reference (FR-001, edge case "Image storage"). Covers by id are not
  subject to the Covers API's per-IP limit for ISBN/OLID access. `?default=false` makes the service
  answer 404 instead of a blank placeholder image when it has no cover, so the image's `error` event
  fires and our placeholder is shown (FR-005).
- **Alternatives considered**: Cover by ISBN (`/b/isbn/…`; rate-limited and a second lookup per
  render); storing the full URL (bigger, needs validation on load anyway).

## R-04 Book shape: one optional nested `openLibrary` object

- **Decision**: `Book` gains `openLibrary?: OpenLibraryDetails` (all fields optional, at least one
  present). `BookFields` becomes the explicit editable core (`title`, `author`, `isbn`, `year`,
  `copies`) instead of `Omit<Book, "id">`.
- **Rationale**: Presence of `openLibrary` is exactly "this book has Open Library data", which
  drives the details-view credit and the "View on Open Library" link (FR-008, AS7). The edit form
  and validation keep working on `BookFields` untouched, and `updateBook` can merge the core fields
  over the existing book so extras survive edits (FR-003).
- **Alternatives considered**: Flat optional fields on `Book` (credit rule would have to inspect
  seven fields; validation would mix editable and read-only fields).

## R-05 Carrying the extras from lookup to Save (FR-002)

- **Decision**: `LookupOutcome` `found` gains `openLibrary: OpenLibraryDetails | undefined`;
  `useIsbnLookup`'s `onFound` receives it as a second argument. `BookFormDialog` (add mode) keeps it
  in local state `lookedUp`; any edit to the ISBN field clears it (in the same `change("isbn")`
  branch that already cancels the lookup). `onSave(fields, openLibrary?)` passes it on; the page
  calls `addBook(fields, openLibrary)`.
- **Rationale**: Clearing on any ISBN edit is the simplest rule that satisfies "changed after the
  lookup" and matches 003's "an answer for the old ISBN is never applied". State stays local to the
  form (Principle V).
- **Alternatives considered**: Comparing normalised ISBNs on Save (keeps extras if the user edits
  and restores the ISBN; extra logic for no requirement); a lookup cache in `useCatalog` (global-ish
  state, YAGNI).

## R-06 Storage version 2 and the version 1 upgrade

- **Decision**: `loadCatalog` accepts `version: 1` and `version: 2`. Version 1 books are read with
  the existing `isBook` rules and any unknown properties are dropped (as today). Version 2 books use
  the same core rules plus `isOpenLibraryDetails` for the optional `openLibrary` property (field
  rules in [data-model.md](./data-model.md)). `saveCatalog` always writes `version: 2`. Loading
  never writes, so an untouched version 1 catalog stays version 1 and keeps loading (edge case).
  Any other version, or any malformed book or `openLibrary` value, is `unreadable` (existing rule →
  sample books).
- **Rationale**: The upgrade is a pure widening (all new fields optional), so v1 → in-memory model is
  lossless and the first `commit()` naturally writes v2 (FR-010). Re-validating `url` and `coverId`
  on load keeps tampered storage from injecting arbitrary `href`/`src` values.
- **Alternatives considered**: Rewriting the catalog to v2 on load (writes without a user change,
  not required); dropping only the bad `openLibrary` value instead of the whole catalog (friendlier,
  but inconsistent with 002's all-or-nothing rule; can be revisited if needed).

## R-07 Cover component and failure handling

- **Decision**: `BookCover({ coverId, title, size })` renders `<img src alt="Cover of {title}"
  width height loading="lazy" (list only) decoding="async">` with fixed Tailwind box sizes
  (`small`: 48 × 72 px; `medium`: 128 × 192 px, `object-contain`, neutral background). On the
  image's `error` event it switches to the placeholder (local `failed` state, reset by keying on
  `coverId`). The placeholder is a same-size `<div aria-hidden="true">` with a neutral fill and a
  simple inline SVG book outline; no `<img>` is rendered when there is no `coverId` or it failed.
- **Rationale**: Fixed boxes prevent layout shift and keep the 320 px layout predictable; failure is
  handled per instance, so a medium cover failing in the details view does not affect the list
  (edge case). Decorative placeholder satisfies FR-005; no broken-image icon can appear because the
  `<img>` is removed on error.
- **Alternatives considered**: CSS `onerror` fallbacks or a fallback `src` (would still be an image
  with alt text, and would add a placeholder asset); `<picture>` (no benefit).

## R-08 Details view: reuse `Modal`, focus returns through the existing focus-target mechanism

- **Decision**: New `BookDetailsDialog` built on the existing native-`<dialog>` `Modal` (title = book
  title, Escape → `onCancel`). A visible **Close** button is the initial focus. `CatalogPage`
  `DialogState` gains `{ kind: "details", bookId }`; `BookButtonKind` gains `"details"` so the
  existing `buttonRef` map and `pendingFocus` effect return focus to the **Details** button that
  opened it (FR-011).
- **Rationale**: `Modal` already gives focus containment, inert background and Escape handling
  (002 R-04); the focus-return pattern already exists for Edit/Remove. No new mechanism.
- **Alternatives considered**: A separate route/page (out of scope, no router); a disclosure inside
  the list item (spec assumption says modal dialog).

## R-09 "Data from Open Library" credit placement

- **Decision**: One `OpenLibraryCredit` component: `<p><a href="https://openlibrary.org/">Data from
  Open Library</a></p>`. Shown once below the list when any **shown** (filtered) book has a
  `coverId`, and once at the end of the details view when the book has `openLibrary`. Links open in
  the same tab, as does "View on Open Library".
- **Rationale**: Matches the spec assumption (once per view, not per book). Same-tab links avoid an
  unannounced new window (WCAG G201 would need extra copy); the catalog is saved, so leaving is safe.
- **Alternatives considered**: Credit per book (noisy); credit always shown (shows attribution when
  no Open Library data is visible).

## R-10 List layout with covers at 320 px

- **Decision**: `BookListItem` becomes `flex gap-3` with the small cover (`shrink-0`) on the left and
  the existing content in a `min-w-0 flex-1` column. Buttons order: **Details**, **Edit**,
  **Remove**, each with a book-specific accessible name (`Details for {title}`). The details view
  stacks cover above the field list below `sm`, side by side from `sm` up; long values use
  `break-words`; subjects render as a `<ul>` inside their `<dd>`.
- **Rationale**: 48 px cover + 12 px gap leaves ≥ 220 px for text at 320 px. Accessible names follow
  the existing `Edit {title}` / `Remove {title}` pattern.
- **Alternatives considered**: Cover above the text on mobile (doubles item height for every book).

## R-11 Testing without real covers or Open Library

- **Decision**:
  - Vitest/jsdom does not fetch images, so unit tests assert `src`/`alt` and dispatch
    `fireEvent.error(img)` to test the fallback. The existing default-rejecting `fetch` stays.
  - A new recorded answer `tests/fixtures/open-library/full-details.json` for
    `ISBN:9780132350884` carries every extra field, 7 subjects (to prove the cap of 5), a cover and
    a key. Existing 003 fixtures are untouched so 003 tests keep their meaning.
  - A new Playwright helper `mockCovers(page, mode)` routes `https://covers.openlibrary.org/**` and
    either fulfils with a tiny in-memory PNG (base64 constant, no binary file) or aborts (failure
    case); it counts calls like `mockOpenLibrary`.
  - `seedCatalog` (writes v1) stays for the upgrade tests; a new `seedCatalogV2` writes v2.
  - e2e asserts "no broken image" with `img.complete && img.naturalWidth > 0` for every `<img>`.
- **Rationale**: Same approach as 003 R-10: deterministic, offline, no new dependency.
- **Alternatives considered**: Committing image files (binary churn for no benefit); MSW
  (new dependency).

## R-12 No new dependencies, no configuration

- **Decision**: No runtime or dev dependency is added; no environment variable is needed (public,
  keyless endpoints).
- **Rationale**: Principle V; spec assumption "No new runtime library".
