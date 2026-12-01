# Implementation Plan: Library Management — Book Catalog

**Branch**: `002-library-book-catalog` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-library-book-catalog/spec.md` (GitHub issue #12)

## Summary

Replace the placeholder home page with a browser-only book catalog for library staff. The existing
app shell (header, main, footer) is renamed "Library Catalog" and the main area shows a sorted list
of books persisted in `localStorage`, seeded with six sample books on first visit. Staff can search
by title or author, add and edit books through one validated form, and remove books after a
confirmation. Logic (ISBN check digits, validation, storage parsing, sorting, filtering) lives in
pure TypeScript modules under `src/catalog/`; a single `useCatalog` hook owns the book array; the
add/edit form and remove confirmation are native modal `<dialog>`s, one at a time. No new runtime
dependencies. Delivered as five stacked pull requests, one per user story, each test-first with
Vitest/RTL and Playwright + axe.

## Technical Context

**Language/Version**: TypeScript 6.x (strict + extra strictness flags in `tsconfig.json`), on Node.js `>=22.12`

**Primary Dependencies**: Runtime: `react`, `react-dom` 19.x only (unchanged). Build: Vite 8, `@vitejs/plugin-react`, Tailwind CSS v4 via `@tailwindcss/vite`

**Storage**: Browser `localStorage`, key `library-catalog`, versioned JSON envelope (research R-02)

**Testing**: Vitest 5 + jsdom + React Testing Library + jest-dom (logic and component tests, with a `<dialog>` polyfill in `src/test/setup.ts`); Playwright (Chromium) + `@axe-core/playwright` (end-to-end, persistence across reload, accessibility)

**Target Platform**: Current evergreen desktop and mobile browsers; static build (`dist/`)

**Project Type**: Single-page web app (frontend only, single project at the repository root)

**Performance Goals**: Search narrows a 200-book list within 500 ms of each keystroke (SC-003); in practice synchronous filtering of 200 items is sub-millisecond

**Constraints**: No backend, routing, auth or new runtime dependency; WCAG 2.1 AA; keyboard-only operable; no horizontal scroll from 320 px; Tailwind utilities only; app keeps working when storage is unavailable

**Scale/Scope**: 1 page, ~9 small components, 5 logic modules + 1 hook; hundreds of books per browser; 5 user stories / 26 acceptance scenarios

All Technical Context items are resolved; see [research.md](./research.md) for decisions and alternatives.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc --noEmit` clean | PASS: existing strict `tsconfig.json` covers all new code. Stored data is parsed from `unknown` with an `isBook` type guard, not cast | PASS |
| II. Test-First | Tests before code, seen failing; RTL queries by role/label/text; Playwright for e2e + a11y; every acceptance scenario → ≥1 test | PASS: traceability table below maps all 26 scenarios; `tasks.md` must order each test task before its implementation task | PASS |
| III. Tooling Contract | Exactly the five gate scripts, non-interactive | PASS: scripts unchanged | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, WCAG 2.1 AA, Tailwind only, mobile-first from 320 px, axe scan per page | PASS: native `<dialog>`, labelled inputs with `aria-describedby` errors, heading order h1→h2→h3, card list instead of a table; axe scans of 6 page states ([UI contract](./contracts/catalog-page-ui.md)) | PASS |
| V. Simplicity | Small components; justified dependencies; no global state; YAGNI | PASS: no new runtime dependency (R-01); state in one hook used by one page component, no context or store (R-03); no debounce, pagination or error summary (YAGNI) | PASS |
| Stack & Constraints | Node LTS, npm + lock file, Vite, ESLint TS + Hooks, no secrets | PASS: no new packages, so `package-lock.json` is unchanged | PASS |
| Workflow | One PR per user story, stacked | PASS: Project Structure "Delivery by story" lists what each story's PR contains | PASS |

**Runtime dependency justification (Principle V)**: none added.

### Acceptance-scenario traceability (FR-022, SC-007)

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/**`). Each row names the primary test file;
the final test names are fixed in `tasks.md`.

| Scenario | Unit / component | E2E |
|----------|------------------|-----|
| US1-AS1 first visit: name, footer, sorted samples, 5 details | `App.test.tsx`, `BookList.test.tsx`, `catalog.test.ts` (sort) | `catalog-browse.spec.ts` |
| US1-AS2 reload keeps books and order | `useCatalog.test.tsx` (load stored) | `catalog-browse.spec.ts` |
| US1-AS3 stored empty → empty state, no samples | `storage.test.ts`, `CatalogPage.test.tsx` | `catalog-browse.spec.ts` |
| US1-AS4 unreadable → samples | `storage.test.ts` | `catalog-browse.spec.ts` |
| US1-AS5 missing year → "Not known" | `BookListItem.test.tsx` | — |
| US2-AS1 add valid → sorted, persists | `CatalogPage.test.tsx` | `catalog-add.spec.ts` |
| US2-AS2 missing/space-only title, author | `validation.test.ts`, `BookFormDialog.test.tsx` | — |
| US2-AS3 invalid ISBN | `isbn.test.ts`, `validation.test.ts` | — |
| US2-AS4 duplicate ISBN (any formatting) | `validation.test.ts`, `BookFormDialog.test.tsx` | `catalog-add.spec.ts` |
| US2-AS5 year rule (current ok, next year, 3/5 digits) | `validation.test.ts` | — |
| US2-AS6 copies rule (1 ok; 0, -1, 1.5, text, empty) | `validation.test.ts` | — |
| US2-AS7 all errors at once, focus first invalid | `BookFormDialog.test.tsx` | `catalog-add.spec.ts` (+ axe with errors) |
| US2-AS8 cancel/Escape, focus to opener | `CatalogPage.test.tsx` | `catalog-add.spec.ts` (Escape) |
| US3-AS1 title substring, any case, sorted, per keystroke | `catalog.test.ts` (filter), `CatalogPage.test.tsx` | `catalog-search.spec.ts` (+ 200-book timing, SC-003) |
| US3-AS2 author substring | `catalog.test.ts` | `catalog-search.spec.ts` |
| US3-AS3 no results, announced, distinct message | `CatalogPage.test.tsx` | `catalog-search.spec.ts` (+ axe) |
| US3-AS4 clear → all books | `CatalogPage.test.tsx` | `catalog-search.spec.ts` |
| US4-AS1 edit prefilled, focus in form | `BookFormDialog.test.tsx` | `catalog-edit.spec.ts` |
| US4-AS2 save edit → re-sorted, persists | `CatalogPage.test.tsx` | `catalog-edit.spec.ts` |
| US4-AS3 own ISBN not a duplicate | `validation.test.ts` | — |
| US4-AS4 rule violations incl. other book's ISBN | `validation.test.ts`, `CatalogPage.test.tsx` | — |
| US4-AS5 cancel edit, focus to its Edit button | `CatalogPage.test.tsx` | `catalog-edit.spec.ts` |
| US5-AS1 confirmation names book, focus inside | `ConfirmRemoveDialog.test.tsx` | `catalog-remove.spec.ts` |
| US5-AS2 confirm → removed, persists, focus heading | `CatalogPage.test.tsx` | `catalog-remove.spec.ts` |
| US5-AS3 cancel/Escape → kept, focus Remove button | `CatalogPage.test.tsx` | `catalog-remove.spec.ts` (Escape, + axe) |
| US5-AS4 remove last → empty, stays empty | `CatalogPage.test.tsx` | `catalog-remove.spec.ts` |

Edge cases are covered in the logic suites (whitespace, ISBN formatting and `x`, year/copies
boundaries, sort ties and case, search trimming, damaged data, storage throwing) and in
`CatalogPage.test.tsx` (search stays applied after add/edit/remove; one dialog at a time). The
320 px no-horizontal-scroll check with long text and with a dialog open is in
`catalog-browse.spec.ts` and `catalog-add.spec.ts`.

## Project Structure

### Documentation (this feature)

```text
specs/002-library-book-catalog/
├── plan.md                    # This file
├── research.md                # Phase 0: decisions R-01…R-14
├── data-model.md              # Phase 1: Book, form values, catalog load states
├── quickstart.md              # Phase 1: validation guide
├── contracts/
│   ├── catalog-page-ui.md     # UI contract: roles, names, copy, focus, layout, axe states
│   └── catalog-modules.md     # Module contract: logic APIs under src/catalog/
├── checklists/requirements.md # From /speckit-specify
└── tasks.md                   # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
index.html                         # <title> → "Library Catalog"
src/
├── App.tsx                        # shell: SiteHeader, <main><CatalogPage/></main>, SiteFooter
├── App.test.tsx                   # updated: app name, landmarks, single h1
├── components/
│   ├── SiteHeader.tsx             # text → "Library Catalog"
│   └── SiteFooter.tsx             # text → "© Library Catalog"
├── catalog/                       # pure logic + one hook (no JSX)
│   ├── types.ts                   # Book, BookFields, BookFormValues, ValidationResult
│   ├── isbn.ts / isbn.test.ts
│   ├── validation.ts / validation.test.ts
│   ├── catalog.ts / catalog.test.ts         # sortBooks, filterBooks
│   ├── storage.ts / storage.test.ts         # loadCatalog, saveCatalog, isBook
│   ├── sampleBooks.ts
│   └── useCatalog.ts / useCatalog.test.tsx
├── features/catalog/              # catalog UI components
│   ├── CatalogPage.tsx / CatalogPage.test.tsx   # owns query, dialog, announcement, focus
│   ├── SearchField.tsx
│   ├── BookList.tsx / BookList.test.tsx         # list, empty state, no-results
│   ├── BookListItem.tsx / BookListItem.test.tsx
│   ├── BookFormDialog.tsx / BookFormDialog.test.tsx
│   ├── ConfirmRemoveDialog.tsx / ConfirmRemoveDialog.test.tsx
│   ├── Modal.tsx                  # <dialog> wrapper: showModal, cancel → onCancel
│   └── TextField.tsx              # label + input + error with aria-describedby
└── test/setup.ts                  # + HTMLDialogElement showModal/close polyfill
tests/e2e/
├── home.spec.ts                   # updated: new name/content; 320/1280 px; axe
├── catalog-browse.spec.ts         # US1
├── catalog-add.spec.ts            # US2
├── catalog-search.spec.ts         # US3
├── catalog-edit.spec.ts           # US4
├── catalog-remove.spec.ts         # US5
├── helpers/catalog.ts             # seedCatalog(page, books), validIsbn13(n), expectNoA11yViolations, expectNoHorizontalScroll
└── zz-manual-v3.spec.ts           # removed (manual probe, research R-13)
```

**Structure Decision**: Keep the single-project layout from feature 001. Pure logic goes in
`src/catalog/` (no React, except the hook) so validation and persistence are tested without
rendering; UI goes in `src/features/catalog/`, one component per file, tests colocated (the Vitest
`include` glob `src/**/*.test.{ts,tsx}` already covers both). E2E specs are split per story so
each story's PR adds exactly one spec file.

### Delivery by story (one stacked PR each)

| Story PR | Adds or changes |
|----------|-----------------|
| US1 Browse | `types`, `isbn`, `catalog.sortBooks`, `storage`, `sampleBooks`, `useCatalog` (load only), `CatalogPage`, `BookList`, `BookListItem`, shell renames, `index.html` title, updated `App.test.tsx` + `home.spec.ts`, removed `zz-manual-v3.spec.ts`, `helpers/catalog.ts`, `catalog-browse.spec.ts` |
| US2 Add | `validation`, `useCatalog.addBook` + save, `Modal`, `TextField`, `BookFormDialog` (add mode), dialog polyfill, announcement region, `catalog-add.spec.ts` |
| US3 Search | `catalog.filterBooks`, `SearchField`, no-results state, `catalog-search.spec.ts` |
| US4 Edit | `useCatalog.updateBook`, `BookFormDialog` edit mode, Edit buttons, `catalog-edit.spec.ts` |
| US5 Remove | `useCatalog.removeBook`, `ConfirmRemoveDialog`, Remove buttons, `catalog-remove.spec.ts` |

`isValidIsbn` is introduced in US1 because `isBook` needs it to decide whether stored data is
readable (US1-AS4).

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- The constitution re-check after Phase 1 passes on every row (table above).
- Risk: jsdom has no `showModal()`; mitigated by the setup polyfill, with real Escape, focus
  containment and backdrop behaviour verified in Playwright (R-04).
- Risk: `crypto.randomUUID` requires a secure context; `localhost` and HTTPS deployments qualify. A
  plain-HTTP deployment on another host is out of scope (no deployment in this feature).
