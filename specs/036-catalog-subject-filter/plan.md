# Implementation Plan: Filter the Catalog by Subject

**Branch**: `036-catalog-subject-filter` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/036-catalog-subject-filter/spec.md` (GitHub story #36, epic #35)

## Summary

Add a **Subject** filter to the catalog toolbar, next to the title/author search. Its options are
derived on every render from the subjects already stored on looked-up books
(`book.openLibrary.subjects`), grouped case- and space-insensitively, labelled with the most-used
spelling and counted once per book, sorted A–Z. The control is a native `<details>` disclosure with a
checkbox group and a **Clear subjects** button (no new dependency). Staff select any number of
subjects; the list shows books with any of them that also match the search text, in the existing
title-then-author order. The selection is local `CatalogPage` state, pruned in the same render
whenever the catalog changes so a vanished subject also leaves the selection. With no subjects in
the catalog the filter is hidden and a hint explains that subjects come from Open Library lookups.
Four pure functions are added beside `sortBooks`/`filterBooks` in `src/catalog/catalog.ts`; one new
presentational component `SubjectFilter`; no storage change.

## Technical Context

**Language/Version**: TypeScript 6.x (strict, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), Node.js `>=22.12`

**Primary Dependencies**: Runtime `react`, `react-dom` 19.x only (unchanged). Build: Vite 8, Tailwind CSS v4. No external service used by this feature (subjects come from data already stored by #17/#19)

**Storage**: Browser `localStorage`, version 2 envelope (unchanged; read-only for this feature)

**Testing**: Vitest 5 + jsdom + React Testing Library + jest-dom; Playwright (Chromium) + `@axe-core/playwright`; Open Library mocked via existing `tests/fixtures/open-library/` and e2e helpers

**Target Platform**: Evergreen desktop and mobile browsers; static build

**Project Type**: Single-page web app (frontend only, single project at repository root)

**Performance Goals**: Options and filtered list recompute synchronously per render; catalogs of a few hundred books (≤ 5 subjects each) stay well within one frame, consistent with the search feature's 200-book check

**Constraints**: No new dependency, no network in tests, WCAG 2.1 AA, keyboard-only, visible focus, no horizontal scroll from 320 px, Tailwind utilities only, stored catalog never changed by filtering, existing behaviour unchanged

**Scale/Scope**: 1 story / 11 acceptance scenarios + 8 edge cases; changed: `catalog.ts`, `CatalogPage.tsx`, `BookList.tsx`; new: `SubjectFilter.tsx`, `tests/e2e/catalog-subject-filter.spec.ts`; no new fixtures

All Technical Context items are resolved; see [research.md](./research.md) (R-01…R-10).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc` clean | PASS: `SubjectOption` interface, keys as `string`, selection `readonly string[]`; no `any` | PASS |
| II. Test-First | Tests first, seen failing; RTL by role/label/text; Playwright e2e + a11y; every scenario → ≥ 1 test | PASS: traceability table below maps all 11 scenarios and the edge cases; `tasks.md` must order each test before its code | PASS |
| III. Tooling Contract | Five scripts unchanged, non-interactive | PASS: no script changes | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, AA, Tailwind only, 320 px, axe per page | PASS: native `<details>`/`<summary>`, `<fieldset>`, labelled checkboxes, real button; two axe states + 320 px check ([UI contract](./contracts/subject-filter-ui.md)) | PASS |
| V. Simplicity | Small components, justified deps, local state, YAGNI | PASS: one presentational component; pure logic in the existing catalog module; selection is local page state; no persistence, no "match all" mode, no subject search box | PASS |
| Stack & Constraints | npm + lock file, no secrets | PASS: no package changes | PASS |
| Workflow | One PR per story | PASS: single story → single PR | PASS |

**Runtime dependency justification (Principle V)**: none added.

**Security note**: subject strings come from validated stored data and are rendered as React text
(escaped); they never reach `href`, `src` or HTML injection points.

### Acceptance-scenario traceability (FR-012, SC-006)

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/catalog-subject-filter.spec.ts`). Names are
proposals; final names are recorded after implementation.

| Scenario | Unit / component | E2E |
|----------|------------------|-----|
| AS1 options = subjects, A–Z, correct counts | `catalog.test.ts › subjectOptions › AS1 lists distinct subjects A–Z with book counts`; `SubjectFilter.test.tsx › AS1 renders one checkbox per option labelled "label (count)"`; `CatalogPage.test.tsx › story #36 AS1 AS4 lists the stored subjects A–Z with merged variants and counts` | `AS1 AS2 AS3 selecting and clearing subjects filters the list` |
| AS2 two selected → books with either, sorted | `catalog.test.ts › filterBySubjects › AS2 keeps books with any selected subject in input order`; `CatalogPage.test.tsx › story #36 AS2 selecting subjects shows books with any of them in title order` | same as AS1 |
| AS3 clear → all books | `SubjectFilter.test.tsx › AS3 Clear subjects empties the selection`; `CatalogPage.test.tsx › story #36 AS3 clearing shows every book` | same as AS1 |
| AS4 case/space variants → one option, count 2 | `catalog.test.ts › subjectOptions › AS4 merges case and surrounding-space variants` | `AS4 AS5 variant spellings show as one option` |
| AS5 label = most-used spelling, tie → first A–Z | `catalog.test.ts › subjectOptions › AS5 labels with the most-used spelling`, `AS5 breaks a tie with the spelling first A–Z` | same as AS4 |
| AS6 add looked-up book → new option immediately | `CatalogPage.test.tsx › story #36 AS6 adding a looked-up book adds its subjects` (fetch injected `full-details.json`) | `AS6 adding a looked-up book shows its subjects without a reload` (`mockOpenLibrary`) |
| AS7 delete/edit/refresh removes option + selection | `catalog.test.ts › keepAvailable › AS7 drops keys without an option`; `CatalogPage.test.tsx › story #36 AS7 deleting the only book with a selected subject removes it from the selection`, `AS7 refreshing a book so it loses a selected subject prunes the selection` | `AS7 deleting the last book with a selected subject removes the option` |
| AS8 no subjects → hidden + hint | `CatalogPage.test.tsx › story #36 AS8 sample books show the hint and no Subject filter` | `AS8 sample-only catalog shows the hint and passes axe` |
| AS9 search + subject combined | `catalog.test.ts › AS9 search and subjects must both match`; `CatalogPage.test.tsx › story #36 AS9 search text and a subject combine` | `AS9 search text and a subject combine` |
| AS10 keyboard only, labels, focus, axe | `SubjectFilter.test.tsx › AS10 Clear subjects moves focus to the summary` | `AS10 the filter works with the keyboard alone` + axe with panel open and two options checked |
| AS11 320 px usable | — | `AS11 no horizontal scroll at 320 px with the filter open` (`expectNoHorizontalScroll`) |

Edge cases:
- no subjects / empty catalog → AS8 tests plus `subjectOptions › returns [] for books without subjects`;
- mixed books → `filterBySubjects › excludes books without subjects when a subject is selected` and `› empty selection keeps every book`;
- last subject-bearing book removed → `CatalogPage.test.tsx › story #36 edge case removing the last book with subjects hides the filter and shows the hint`;
- same subject twice on one book → `subjectOptions › counts a book once per subject key`;
- blank subjects → `subjectOptions › ignores empty and whitespace-only subjects` (built in-memory; storage already rejects them on load);
- search + selection match nothing → `CatalogPage.test.tsx › story #36 edge case no match shows "No books match “…” in the selected subjects."`;
- long names / many subjects at 320 px → covered by AS11 e2e seed (long subject names, ≥ 15 options).

Further tests added during implementation: `catalog.test.ts › subjectKey` (3 tests),
`› subjectOptions › trims labels`, `› filterBySubjects › matches case- and space-insensitively`,
`› keepAvailable › returns the same array when nothing is dropped`; `SubjectFilter.test.tsx` summary
open/close, group name, check/uncheck, selected count and Clear-subjects visibility tests;
`BookList.test.tsx › story #36` no-results wording (with / without selected subjects);
`CatalogPage.test.tsx › story #36 FR-009 filtering never changes the stored catalog`. The edit form
does not expose subjects, so AS7's "edit" path is the refresh test.

Final names were recorded after implementation (T016). Existing tests that changed: none; the full
e2e suite passed unchanged with the new tabbable summary (T015).

Existing tests that change (planning note): none expected. The hint adds text to the sample-only page and the
filter adds one tabbable element before **Add book** only when subjects exist; `catalog-search`,
`catalog-browse` and `CatalogPage.test.tsx` use sample books (no subjects) and do not tab through the
toolbar. Any e2e that seeds subject-bearing books and tabs from the search field to **Add book**
must be checked during implementation.

## Project Structure

### Documentation (this feature)

```text
specs/036-catalog-subject-filter/
├── plan.md                         # This file
├── research.md                     # Phase 0: decisions R-01…R-10
├── data-model.md                   # Phase 1: derived SubjectOption / selection rules
├── quickstart.md                   # Phase 1: validation guide
├── contracts/
│   ├── subject-filter-ui.md        # UI contract: toolbar, disclosure, behaviour, axe states
│   └── subject-filter-modules.md   # Module + component contract
├── checklists/requirements.md      # From /speckit-specify
└── tasks.md                        # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── catalog/
│   └── catalog.ts / catalog.test.ts                   # CHANGED: subjectKey, subjectOptions, filterBySubjects, keepAvailable
└── features/catalog/
    ├── SubjectFilter.tsx / SubjectFilter.test.tsx      # NEW: <details> disclosure with checkbox group + Clear subjects
    ├── CatalogPage.tsx / CatalogPage.test.tsx          # CHANGED: selection state + pruning, toolbar filter/hint, composed filtering
    └── BookList.tsx / BookList.test.tsx                # CHANGED: no-results wording when subjects are selected
tests/
└── e2e/
    └── catalog-subject-filter.spec.ts                  # NEW: AS1–AS11 + edge cases (seedCatalogV2, mockOpenLibrary)
```

**Structure Decision**: Keep the single-project layout of earlier features. Pure logic joins the
existing catalog filtering module (FR-012); the UI is one small presentational component owned by
`CatalogPage`, which already owns the search query. Existing fixtures (`full-details.json`,
`clean-code.json`) and e2e helpers (`seedCatalogV2`, `mockOpenLibrary`, `expectNoA11yViolations`,
`expectNoHorizontalScroll`) are reused.

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- Constitution re-check after Phase 1 passes on every row (table above).
- Risk 1: React Hooks lint (v7) may reject the render-time selection pruning. Mitigation: research
  R-06 fallback (mutators return the next catalog; handlers prune with the same pure
  `keepAvailable`). Behaviour and tests are identical either way.
- Risk 2: `"History"` vs `"history"` compare equal under the base-sensitivity collator. Mitigation:
  code-unit tie-break (R-04) with a dedicated unit test.
- Risk 3: the open panel overlapping the list from `sm` up could hide content or trap layout at
  320 px. Mitigation: in-flow panel below `sm`, absolute only from `sm`, width capped to viewport;
  covered by the AS11 e2e test.
- Risk 4: AS6 e2e must seed a catalog whose ISBNs differ from the fixture's (`9780132350884`) to avoid
  the duplicate-ISBN rule; the sample "Clean Code" shares it.
