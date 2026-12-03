# Implementation Plan: Refresh an Existing Book from Open Library

**Branch**: `019-refresh-book-details` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/019-refresh-book-details/spec.md` (GitHub story #19, epic #15)

## Summary

Show the existing **Look up on Open Library** button and status line (feature 003) next to the ISBN
field of the edit form, reusing `useIsbnLookup`, `runLookup` and `applyLookup` in `BookFormDialog`
unchanged; **Search Open Library** stays add-only. A successful lookup replaces Title, Author and Year
and remembers the feature 004 extras in form state; ISBN and Copies are never touched and nothing is
stored until **Save**. To tell "no lookup" apart from "lookup found no extras", the form keeps
`lookedUp: { openLibrary } | null` and the edit save passes `undefined` (keep stored extras), an
object (replace as a whole) or `null` (remove). `useCatalog.updateBook` gains that optional third
argument; `CatalogPage` forwards it. Cancel, stale-answer protection, validation and the
duplicate-ISBN rule already work as required and are proven by tests. No storage change, no new
dependency, no new fixture.

## Technical Context

**Language/Version**: TypeScript 6.x (strict, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), Node.js `>=22.12`

**Primary Dependencies**: Runtime `react`, `react-dom` 19.x only (unchanged). Build: Vite 8, Tailwind CSS v4. External: Open Library Books API (existing, via `lookupIsbn`), Covers API (existing, `<img>` only)

**Storage**: Browser `localStorage`, version 2 envelope from feature 004 (unchanged shape); an edit may now replace or remove a book's `openLibrary`

**Testing**: Vitest 5 + jsdom + RTL + jest-dom with injected `fetch` answers from `tests/fixtures/open-library/`; Playwright (Chromium) + `@axe-core/playwright` with `page.route` for both Open Library hosts and `page.clock` for the timeout

**Target Platform**: Evergreen desktop and mobile browsers; static build; browser calls Open Library directly (CORS)

**Project Type**: Single-page web app (frontend only, single project at repository root)

**Performance Goals**: One lookup request per press; result within a few seconds on a normal connection; no extra requests on edit-form open

**Constraints**: 10 s timeout (`LOOKUP_TIMEOUT_MS`), one lookup at a time, no real network in tests, no new dependency, WCAG 2.1 AA, keyboard-only, no horizontal scroll from 320 px, Tailwind utilities only, existing behaviour unchanged (SC-006)

**Scale/Scope**: 1 story / 11 acceptance scenarios + 8 edge cases; 3 changed source modules (`useCatalog.ts`, `BookFormDialog.tsx`, `CatalogPage.tsx`); 1 new e2e spec; no new fixtures

All Technical Context items are resolved; see [research.md](./research.md) (R-01…R-09).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc` clean | PASS: `OpenLibraryDetails \| null` argument and `LookedUp \| null` state are precise; `openLibrary` removed by destructuring, never set to `undefined` | PASS |
| II. Test-First | Tests first, seen failing; RTL by role/label/text; Playwright e2e + a11y; every scenario → ≥ 1 test | PASS: traceability table below maps all 11 scenarios; `tasks.md` must order each test before its code | PASS |
| III. Tooling Contract | Five scripts unchanged, non-interactive | PASS: no script changes | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, AA, Tailwind only, 320 px, axe per page | PASS: reuses the add form's verified button (`aria-disabled`, keeps focus) and `role="status"` line; 2 axe states + 320 px check in the edit form ([UI contract](./contracts/refresh-ui.md)) | PASS |
| V. Simplicity | Small components, justified deps, local state, YAGNI | PASS: no new component, hook or module; one flag widened (`withLookup`), one optional argument added; state stays local to the form; no bulk/automatic refresh | PASS |
| Stack & Constraints | npm + lock file, no secrets, config via env | PASS: no package changes | PASS |
| Workflow | One PR per story | PASS: single story → single PR | PASS |

**Runtime dependency justification (Principle V)**: none added.

**Security note**: no new input reaches `href` or `src`. Refreshed extras come from the existing
`toOpenLibraryDetails` parser (cover id is a positive integer, URL matches `BOOK_PAGE_URL`) and are
re-validated by `isOpenLibraryDetails` on load.

### Acceptance-scenario traceability (FR-013)

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/catalog-refresh.spec.ts`). Final test names,
recorded after implementation (T013); every proposed name was kept.

| Scenario | Unit / component | E2E |
|----------|------------------|-----|
| AS1 edit form shows the lookup button next to ISBN | `BookFormDialog.test.tsx › Refresh › AS1 the edit form shows Look up on Open Library after the ISBN field and no Search Open Library` | `AS1 AS2 AS3 AS4 refreshes Clean Code, saves, and shows cover and details after a reload` |
| AS2 lookup fills Title/Author/Year, announces, stores nothing | `BookFormDialog.test.tsx › Refresh › AS2 a lookup fills Title, Author and Year and announces "Details filled in from Open Library" without calling onSave` | same as AS1 (stored catalog unchanged before Save) |
| AS3 Save shows cover in list and details view, survives reload | `useCatalog.test.tsx › AS3 updateBook(id, fields, extras) replaces and stores the extras`; `CatalogPage.test.tsx › story #19 AS3 refreshing a sample book shows its cover and details` | same as AS1 (`mockCovers(page, "image")`, reload, `expectNoBrokenImages`) |
| AS4 ISBN and copies unchanged | `BookFormDialog.test.tsx › Refresh › AS4 Save passes the ISBN exactly as typed and the original copies` | same as AS1 |
| AS5 Cancel leaves the book exactly as it was | `CatalogPage.test.tsx › story #19 AS5 Cancel after a lookup leaves the stored book unchanged` | `AS5 Cancel after a lookup leaves the book unchanged after a reload` |
| AS6 not found: message, nothing changed | `BookFormDialog.test.tsx › Refresh › AS6 not found shows the message and keeps every field; Save keeps extras` | `AS6 not found shows its message and the book is unchanged` |
| AS7 unreachable / timeout: message + Try again, nothing changed | `BookFormDialog.test.tsx › Refresh › AS7 a network error shows the message and Try again and keeps every field` | `AS7 AS11 a network error shows Try again, passes axe, and the book is unchanged`; `AS7 no answer after 10 seconds shows the error` (`page.clock`) |
| AS8 empty/invalid ISBN: no request, ISBN error | `BookFormDialog.test.tsx › Refresh › AS8 an invalid ISBN shows "ISBN is not valid" and sends no request` | — |
| AS9 duplicate rule ignores own ISBN; another book's ISBN blocked | `BookFormDialog.test.tsx › Refresh › AS9 Save after a lookup is not blocked by the book's own ISBN`, `AS9 another book's ISBN is blocked after a lookup` | — |
| AS10 keyboard only, focus stays in form, status announced | `BookFormDialog.test.tsx › Refresh › AS10 the lookup button keeps focus while loading` | `AS10 AS11 the refresh flow works with the keyboard alone` |
| AS11 axe clean with a lookup result showing | — | axe in `AS10 AS11 …` (result state) and `AS7 AS11 …` (error state) |

Edge cases:
- already has extras → replaced as a whole (`useCatalog.test.tsx › edge case updateBook with extras replaces old extras as a whole`; `BookFormDialog.test.tsx › Refresh › edge case a record with no extras saves null`; `useCatalog.test.tsx › edge case updateBook with null removes openLibrary`);
- no lookup → extras kept (existing `useCatalog.test.tsx › FR-003 updateBook keeps a looked-up book's openLibrary unchanged`; new `BookFormDialog.test.tsx › Refresh › edge case Save without a lookup passes no extras`);
- failed lookup after a successful one (`edge case a failed second lookup keeps the first lookup's values and extras`);
- ISBN changed after lookup (`edge case editing the ISBN after a lookup saves no extras`);
- closed/ISBN changed during a lookup (`edge case editing the ISBN while loading applies nothing`; `CatalogPage.test.tsx › story #19 edge case closing during a lookup changes nothing`);
- repeated presses (`edge case a second press while loading sends no second request`);
- form rules after a lookup (`edge case a record with no authors leaves Author empty and blocks Save`, using `sparse.json`);
- long values at 320 px (e2e `edge case no horizontal scroll at 320 px with a lookup result showing`).

Added during implementation: `BookFormDialog.test.tsx › Refresh › a successful lookup passes the extras
object to onSave` (the "replace" row of data-model.md "Extras update"). `edge case a record with no
extras saves null` answers with a title-only record built from `sparse.json`, because `sparse.json`
itself carries a `url` and so yields `{ url }` extras. AS8 uses ISBN `12345`; `0000000000` passes the
ISBN-10 checksum and is not an invalid ISBN.

Existing tests that change (SC-006): one. `BookFormDialog.test.tsx › ISBN lookup › the Edit dialog has
no lookup button` (feature 003) asserted the opposite of AS1 and was replaced by
`Refresh › AS1 …`. `BookFormDialog.test.tsx › AS1 the edit form has no Search Open Library` still holds. `catalog-edit.spec.ts` uses no Tab sequence past ISBN, so the new
focusable button does not affect it. Add-form behaviour is identical because the shared code path is
unchanged apart from the `withLookup` condition and the add-mode save argument.

## Project Structure

### Documentation (this feature)

```text
specs/019-refresh-book-details/
├── plan.md                    # This file
├── research.md                # Phase 0: decisions R-01…R-09
├── data-model.md              # Phase 1: edit-form lookup state, extras update table
├── quickstart.md              # Phase 1: validation guide
├── contracts/
│   ├── refresh-ui.md          # UI contract: edit dialog with lookup, behaviour, axe states
│   └── refresh-modules.md     # Module contract: updateBook / onSave signatures
├── checklists/requirements.md # From /speckit-specify
└── tasks.md                   # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── catalog/
│   └── useCatalog.ts / useCatalog.test.tsx                 # CHANGED: updateBook(id, fields, openLibrary?: OpenLibraryDetails | null)
└── features/catalog/
    ├── BookFormDialog.tsx / BookFormDialog.test.tsx        # CHANGED: lookup in edit mode, lookedUp: LookedUp | null, edit save argument
    └── CatalogPage.tsx / CatalogPage.test.tsx              # CHANGED: edit handler forwards openLibrary to updateBook
tests/
└── e2e/
    └── catalog-refresh.spec.ts                             # NEW: AS1–AS11 + 320 px edge case
```

**Structure Decision**: Keep the single-project layout of features 001–005. No new modules: the
lookup UI and hook are reused as-is; changes are confined to the form, the page's edit handler and
the catalog hook. Existing fixtures (`full-details`, `clean-code`, `sparse`, `not-found`) and e2e
helpers are reused. One new e2e spec for the single story.

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- Constitution re-check after Phase 1 passes on every row (table above).
- Risk 1: a plain edit wipes extras. Mitigation: `updateBook` keeps extras when the argument is
  omitted (existing FR-003 test stays green) and the form passes nothing when `lookedUp === null`.
- Risk 2: add-form regression from the shared code. Mitigation: all existing `BookFormDialog`,
  `catalog-lookup`, `catalog-details` and `catalog-open-library-search` tests must stay green; add mode
  never passes `null`.
- Risk 3: "Look up on Open Library" button name is now present in both dialogs; tests already scope
  to the open dialog, only one dialog is open at a time.
- Risk 4: `exactOptionalPropertyTypes` forbids `openLibrary: undefined`; removal must destructure the
  property out of the book object.
