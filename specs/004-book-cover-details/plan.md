# Implementation Plan: Show the Cover and Extra Book Details

**Branch**: `004-book-cover-details` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-book-cover-details/spec.md` (GitHub story #17, epic #15)

## Summary

When a book looked up on Open Library (feature 003) is saved, also keep the record's subtitle,
publishers (joined ", "), publish date text, pages, first 5 subjects, numeric cover id and
`openlibrary.org/books/OL…M` link, in one optional `openLibrary` object on the book. They are read
from the same `jscmd=data` answer the lookup already fetches (no extra request) by a new total
parser `toOpenLibraryDetails`, carried in the add form's local state, and dropped if the ISBN is
edited before Save. The catalog list shows a 48 × 72 px cover (`covers.openlibrary.org/b/id/{id}-S.jpg?default=false`)
or a decorative placeholder (no cover, hand-entered, or image `error`), plus a **Details** button
that opens a native-`<dialog>` details view (medium cover, every present field, "View on Open
Library", credit) reusing `Modal` and the existing focus-return mechanism. A "Data from Open
Library" credit appears once per view where Open Library data is shown. Storage moves to version 2:
version 1 still loads losslessly and is rewritten as version 2 at the first change; `url` and
`coverId` are re-validated on load. No new dependencies. Tests intercept both Open Library hosts.

## Technical Context

**Language/Version**: TypeScript 6.x (strict, `exactOptionalPropertyTypes`), Node.js `>=22.12`

**Primary Dependencies**: Runtime `react`, `react-dom` 19.x only (unchanged). Build: Vite 8, Tailwind CSS v4. External: Open Library Books API (existing) and Covers API (new, `<img>` only, no fetch)

**Storage**: Browser `localStorage["library-catalog"]`, envelope version 1 → 2 (read both, write 2); only the cover id is stored, never image data

**Testing**: Vitest 5 + jsdom + RTL + jest-dom (jsdom does not load images; `fireEvent.error` for fallback); Playwright (Chromium) + `@axe-core/playwright` with `page.route` for `openlibrary.org` and `covers.openlibrary.org`

**Target Platform**: Evergreen desktop and mobile browsers; static build; images loaded directly from `covers.openlibrary.org`

**Project Type**: Single-page web app (frontend only, single project at repository root)

**Performance Goals**: No extra request at lookup time; covers lazy-loaded in the list (`loading="lazy"`), fixed-size boxes (no layout shift); stored data grows by at most a few hundred bytes per looked-up book

**Constraints**: No real network in tests; no new dependency; WCAG 2.1 AA; keyboard-only open/close with focus return; no horizontal scroll from 320 px; Tailwind utilities only; existing list/search/add/edit/remove/lookup behaviour unchanged (SC-006)

**Scale/Scope**: 1 story / 13 acceptance scenarios + 10 edge cases; 3 new components, 6 changed source modules, 1 new fixture, 1 new e2e spec + 1 new e2e helper

All Technical Context items are resolved; see [research.md](./research.md) (R-01…R-12).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc` clean | PASS: record and stored data parsed from `unknown` with narrowing (`toOpenLibraryDetails`, `isOpenLibraryDetails`); optional fields respect `exactOptionalPropertyTypes` (absent, not `undefined`) | PASS |
| II. Test-First | Tests first, seen failing; RTL by role/label/text; Playwright e2e + a11y; every scenario → ≥1 test | PASS: traceability table below maps all 13 scenarios; `tasks.md` must order each test before its code | PASS |
| III. Tooling Contract | Five scripts unchanged, non-interactive | PASS: no script changes | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, AA, Tailwind only, 320 px, axe per page | PASS: real `img` alt / `aria-hidden` placeholder (R-07), native modal + focus return (R-08), `dl`/`ul` markup, wrapping layout (R-10), 2 axe states ([UI contract](./contracts/details-ui.md)) | PASS |
| V. Simplicity | Small components, justified deps, local state, YAGNI | PASS: three single-purpose components (`BookCover`, `OpenLibraryCredit`, `BookDetailsDialog`); extras held in add-form local state (R-05); no cache, no re-lookup, no editing of extras | PASS |
| Stack & Constraints | npm + lock file, no secrets, config via env | PASS: public keyless endpoints; lock file unchanged | PASS |
| Workflow | One PR per story | PASS: single story → single PR, stacked on 003 | PASS |

**Runtime dependency justification (Principle V)**: none added.

**Security note**: only values matching `https://openlibrary.org/books/OL\d+M` and a positive
integer cover id can reach `href`/`src`, both when parsing the lookup and when loading storage
(R-02, R-06), so tampered storage cannot inject `javascript:` links or arbitrary image hosts.

### Acceptance-scenario traceability (FR-013)

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/catalog-details.spec.ts` unless noted).
Final test names (T031), as implemented in T006–T016.

| Scenario | Unit / component | E2E |
|----------|------------------|-----|
| AS1 all extra details stored on Save | `openLibrary.test.ts › toOpenLibraryDetails › AS1 maps full-details.json to every extra detail`, `lookupIsbn › AS1 found includes openLibrary for full-details.json, still with one request`; `useIsbnLookup.test.tsx › AS1 onFound receives openLibrary as its second argument`; `BookFormDialog.test.tsx › ISBN lookup › AS1 Save after a lookup passes the extras to onSave`; `useCatalog.test.tsx › AS1 addBook(fields, openLibrary) returns and stores the book with its details` | `AS1 AS2 AS3 AS8 AS13 looks up, saves and shows the cover and every detail` (asserts stored envelope) |
| AS2 small cover with alt in list | `BookCover.test.tsx › AS2 small: an image with the S url, alt text, 48 × 72 and lazy loading`; `BookListItem.test.tsx › AS2 a book with a cover id shows its small cover` | same as AS1 + `expectNoBrokenImages` |
| AS3 Details shows every field + link | `BookDetailsDialog.test.tsx › AS3 is a dialog named by the title, with the subtitle under the heading and focus on Close`, `AS3 shows the medium cover and every field in the contract order`, `AS3 links to the book's Open Library page`; `BookCover.test.tsx › AS3 medium: an image with the M url, 128 × 192`; `BookListItem.test.tsx › AS3 has a Details button first, then Edit and Remove`, `AS3 the Details button shows Details and requests the book's details` | same as AS1 |
| AS4 reload keeps cover and details | `storage.test.ts › AS4 round-trips openLibrary in a version 2 envelope` | `AS4 everything is still there after a reload` |
| AS5 no cover → decorative placeholder | `BookCover.test.tsx › AS5 small/medium with no coverId: no image, only an aria-hidden placeholder`; `BookListItem.test.tsx › AS5 a hand-entered book shows the placeholder and no image` | `AS5 AS7 a book added by hand shows the placeholder and only its own fields` |
| AS6 image error → placeholder (list and details independently) | `BookCover.test.tsx › AS6 an image error swaps to the placeholder and removes the image`; `BookDetailsDialog.test.tsx › AS6 the medium cover failing shows the aria-hidden placeholder and no image` | `AS6 covers that fail to load show placeholders and no broken image` (`mockCovers(page, "fail")`) |
| AS7 hand-entered details: only own fields, no OL link/credit | `BookDetailsDialog.test.tsx › AS7 a hand-entered book shows only Author, ISBN and Copies, a placeholder, and no Open Library links`, `AS7 a hand-entered book with a year shows it` | `AS5 AS7 …` above |
| AS8 credit links to openlibrary.org | `BookList.test.tsx › AS8 shows the credit once, after the list, when a shown book has a cover`, `AS8 shows no credit when no shown book has a cover`, `AS8 shows no credit when the only book with a cover is filtered out`; `CatalogPage.test.tsx › AS8 the list credit follows the search…`; `BookDetailsDialog.test.tsx › AS8 shows the credit for a looked-up book` | asserted in the AS1 test (list and dialog) |
| AS9 version 1 loads intact | `storage.test.ts › AS9 reads a version 1 envelope with every book intact and no openLibrary`, `AS9 loading never writes…`; `useCatalog.test.tsx › AS9 loading a version 1 catalog does not write to storage` | `AS9 AS10 a version 1 catalog loads and becomes version 2 at the first change` |
| AS10 first change writes version 2 | `storage.test.ts › AS10 writes a version 2 envelope under the catalog key`; `useCatalog.test.tsx › AS10 the first add / edit / remove on a loaded version 1 catalog saves version 2 with every book kept` | same as AS9 (one test per change kind is unit-level; e2e uses edit) |
| AS11 keyboard open/close, focus in and back, Escape | `CatalogPage.test.tsx › AS11 Details opens the dialog with focus on Close; Close returns focus to the Details button`, `AS11 Escape closes the details and returns focus to the Details button`; `BookDetailsDialog.test.tsx › AS11 Close calls onClose`, `AS11 Escape (the dialog cancel event) calls onClose` | `AS11 AS13 opens and closes Details with the keyboard only` |
| AS12 no horizontal scroll at 320 px | — | `AS12 no horizontal scroll at 320 px with covers and with details open` (long subtitle/publishers/subjects seeded v2; also checks the dialog itself) |
| AS13 axe clean on list and details | — | axe in the AS1 test (list state 1) and the AS11 test (dialog state 2) |

Edge cases: missing extra fields (`openLibrary.test.ts › edge case Missing extra fields: sparse.json
yields only the url`, `edge case Missing extra fields: <value> is left out, never empty or null` ×10;
`BookDetailsDialog.test.tsx › edge case Missing extra fields: only the extras the book has are shown`);
more than 5 subjects (`toOpenLibraryDetails › edge case More than five subjects: keeps the first 5 in
order`); no cover in record (`edge case No cover in record: no cover → no coverId`, `… a cover URL on
<another host | http: | a non-numeric id | …> gives no coverId`, `a key … that is not /books/OL…M gives no
url`); cover fails only in details (`BookDetailsDialog.test.tsx › AS6`, separate `BookCover` instance);
ISBN changed after lookup (`BookFormDialog.test.tsx › FR-002 editing the ISBN after a lookup (a different
ISBN | the same ISBN retyped) saves no extras`); editing a looked-up book (`useCatalog.test.tsx › FR-003
updateBook keeps a looked-up book's openLibrary unchanged`, `CatalogPage.test.tsx › FR-003 after lookup and
save, editing copies keeps the cover and the details`); v1 left unchanged (`useCatalog.test.tsx › AS9
loading a version 1 catalog does not write to storage`); unreadable data (`storage.test.ts › edge case
Unreadable stored data: <case> → unreadable` ×18, `isOpenLibraryDetails › rejects non-objects and values
that could reach href or src unchecked`); long values (e2e AS12); image storage (`storage.test.ts › edge
case Image storage: the stored envelope holds the cover id only, no image data`).

Existing tests that change (SC-006): `storage.test.ts › writes a version 1 envelope…` becomes
`AS10 writes a version 2 envelope…`, and "an unknown version" uses `3` instead of `2`. `LookupOutcome`
`found` assertions in `openLibrary.test.ts` gain `openLibrary`. Found during implementation (same
cause, AS1 applied to the 003 fixture, which has a subtitle, publisher, pages and key):
`useIsbnLookup.test.tsx`'s `onFound` assertions gain the second argument, and `CatalogPage.test.tsx ›
story #16 AS2 saving after an Open Library lookup…` now expects the stored book's `openLibrary`.
`testActions.ts` `noopActions()` gains `onDetails`. 003 fixtures and e2e specs are unchanged; tab-order
tests in `catalog-add.spec.ts`/`catalog-lookup.spec.ts` only tab inside the dialog and are unaffected by
the new **Details** button.

## Project Structure

### Documentation (this feature)

```text
specs/004-book-cover-details/
├── plan.md                    # This file
├── research.md                # Phase 0: decisions R-01…R-12
├── data-model.md              # Phase 1: OpenLibraryDetails, Book v2, storage v1/v2, view state
├── quickstart.md              # Phase 1: validation guide
├── contracts/
│   ├── details-ui.md          # UI contract: cover, placeholder, Details dialog, credit, layout, axe states
│   └── details-modules.md     # Module contract: changed/new signatures and test helpers
├── checklists/requirements.md # From /speckit-specify
└── tasks.md                   # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── catalog/
│   ├── types.ts                                   # CHANGED: BookFields explicit, OpenLibraryDetails, Book.openLibrary?
│   ├── openLibrary.ts / openLibrary.test.ts       # CHANGED: toOpenLibraryDetails, coverUrl, found.openLibrary
│   ├── useIsbnLookup.ts / useIsbnLookup.test.tsx  # CHANGED: onFound(details, openLibrary)
│   ├── storage.ts / storage.test.ts               # CHANGED: read v1+v2, write v2, isOpenLibraryDetails
│   └── useCatalog.ts / useCatalog.test.tsx        # CHANGED: addBook(fields, openLibrary?), updateBook merges
└── features/catalog/
    ├── BookCover.tsx / BookCover.test.tsx                 # NEW: image or decorative placeholder, error fallback
    ├── OpenLibraryCredit.tsx                              # NEW: "Data from Open Library" link
    ├── BookDetailsDialog.tsx / BookDetailsDialog.test.tsx # NEW: details view on Modal
    ├── BookListItem.tsx / BookListItem.test.tsx           # CHANGED: cover + Details button
    ├── BookList.tsx / BookList.test.tsx                   # CHANGED: list credit
    ├── BookFormDialog.tsx / BookFormDialog.test.tsx       # CHANGED: lookedUp state, onSave(fields, openLibrary?)
    └── CatalogPage.tsx / CatalogPage.test.tsx             # CHANGED: details dialog state + focus return
tests/
├── fixtures/open-library/full-details.json        # NEW: ISBN:9780132350884 with every extra field, 7 subjects
└── e2e/
    ├── catalog-details.spec.ts                    # NEW: AS1–AS13
    └── helpers/
        ├── covers.ts                              # NEW: mockCovers(page, "image" | "fail"), expectNoBrokenImages
        ├── catalog.ts                             # CHANGED: seedCatalogV2, readStored, SeedBook.openLibrary?
        └── openLibrary.ts                         # CHANGED: FixtureName + "full-details"
```

**Structure Decision**: Keep the single-project layout of features 001–003. Parsing and storage
rules stay in `src/catalog/` as pure modules; UI in `src/features/catalog/` with colocated tests.
The new fixture sits beside the 003 fixtures so Vitest and Playwright share it. One new e2e spec for
the single story.

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- Constitution re-check after Phase 1 passes on every row (table above).
- Risk: Open Library changes the `cover` URL format or drops `?default=false` support. Mitigation:
  unparseable cover URLs yield no `coverId` (placeholder), and an image that fails or returns a
  non-image falls back to the placeholder; quickstart §3 is the live check.
- Risk: a single malformed `openLibrary` value makes the whole stored catalog unreadable (sample
  books shown). Accepted for consistency with 002's all-or-nothing rule; only reachable by editing
  storage by hand (R-06).
- Risk: an un-intercepted cover request in an older e2e spec. Mitigation: 003 specs keep using
  fixtures without `cover`, sample books have no covers, and the new spec always installs
  `mockCovers`; covers only render for books with `openLibrary.coverId`.
