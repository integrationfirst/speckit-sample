# Implementation Plan: Look Up a Book by ISBN on Open Library

**Branch**: `003-isbn-open-library-lookup` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-isbn-open-library-lookup/spec.md` (GitHub story #16, epic #15)

## Summary

Add a **Look up on Open Library** button beside the ISBN field of the **Add book** dialog. After the
existing ISBN validity check, the browser calls Open Library's Books API
(`/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data`) once, with a 10-second abortable timeout,
and replaces Title, Author and Year with the record's title, comma-joined author names and first
4-digit year. ISBN and Copies are never touched and nothing is saved until **Save**, which keeps all
existing rules. Not-found, network/unusable-answer and timeout cases show their message (with
**Try again** for the latter two) in a polite live region inside the dialog. Logic is a pure
`openLibrary.ts` module (total function returning a discriminated outcome) plus a `useIsbnLookup`
hook that aborts on unmount or ISBN change; presentation is a small `IsbnLookup` component. No new
dependencies. Tests use injected/stubbed `fetch` (Vitest) and `page.route` + `page.clock`
(Playwright); the real service is never called.

## Technical Context

**Language/Version**: TypeScript 6.x (strict), Node.js `>=22.12`

**Primary Dependencies**: Runtime `react`, `react-dom` 19.x only (unchanged); browser `fetch` + `AbortController`. Build: Vite 8, Tailwind CSS v4

**Storage**: N/A for this feature (catalog `localStorage` from 002 unchanged; lookups are not cached)

**Testing**: Vitest 5 + jsdom + RTL + jest-dom (stubbed `fetch`, fake timers); Playwright (Chromium) + `@axe-core/playwright` with `page.route` fixtures and `page.clock`

**Target Platform**: Evergreen desktop and mobile browsers; static build calling `https://openlibrary.org` directly (CORS)

**Project Type**: Single-page web app (frontend only, single project at repository root)

**Performance Goals**: One HTTP request per lookup; responding lookups finish "within a few seconds" (SC-001), bounded by a hard 10 s timeout

**Constraints**: No real network in tests; no new runtime/dev dependency; WCAG 2.1 AA, keyboard-only, focus stays in the dialog; no horizontal scroll from 320 px; Tailwind utilities only; Edit dialog unchanged

**Scale/Scope**: 1 story / 14 acceptance scenarios + 8 edge cases; 2 new logic modules, 1 new component, 3 small changes to existing files, 1 new e2e spec

All Technical Context items are resolved; see [research.md](./research.md) (R-01…R-11).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Status (pre-research) | Status (post-design) |
|-----------|------|-----------------------|----------------------|
| I. Type Safety | Strict TS, no `any`, `tsc` clean | PASS: response parsed from `unknown` with narrowing (`toLookupDetails`), outcome is a discriminated union | PASS |
| II. Test-First | Tests first, seen failing; RTL by role/label/text; Playwright e2e + a11y; every scenario → ≥1 test | PASS: traceability table below maps all 14 scenarios; `tasks.md` must order each test before its code | PASS |
| III. Tooling Contract | Five scripts unchanged, non-interactive | PASS: no script changes | PASS |
| IV. Accessible, Responsive UI | Semantic HTML, AA, Tailwind only, 320 px, axe per page | PASS: real `<button>`s, `role="status"` inside the dialog (R-07), `aria-disabled` keeps focus (R-08), wrapping ISBN row (R-09), 3 axe states ([UI contract](./contracts/lookup-ui.md)) | PASS |
| V. Simplicity | Small components, justified deps, local state, YAGNI | PASS: fetch logic / state hook / presentation split (R-05); state local to the add form; no cache, retry, env var or MSW (R-10, R-11) | PASS |
| Stack & Constraints | npm + lock file, no secrets, config via env | PASS: public keyless API; no config needed; lock file unchanged | PASS |
| Workflow | One PR per story | PASS: single story → single PR | PASS |

**Runtime dependency justification (Principle V)**: none added.

**Spec wording note**: the spec's "existing 'ISBN is not valid' message" is the existing
`MESSAGES.isbnInvalid` copy, "Enter a valid ISBN-10 or ISBN-13." (R-06). No new copy is introduced
for it.

### Acceptance-scenario traceability (FR-015)

Unit = Vitest (`src/**`), E2E = Playwright (`tests/e2e/catalog-lookup.spec.ts`). Cells give the
final test names (`file › describe › test`, shortened to the leading tag where the name is long).

| Scenario | Unit / component | E2E (`catalog-lookup.spec.ts`) |
|----------|------------------|-----|
| AS1 Clean Code filled, ISBN/copies unchanged, announced, catalog unchanged | `openLibrary.test.ts › lookupIsbn › AS1 resolves found for clean-code.json…`; `useIsbnLookup.test.tsx › AS1 goes idle → loading → filled…`; `BookFormDialog.test.tsx › ISBN lookup › AS1 fills title, author and year…` | `AS1 AS14 fills title, author and year, keeps ISBN and copies, saves nothing` (axe state 1) |
| AS2 Save after lookup adds book | `CatalogPage.test.tsx › CatalogPage: add › story #16 AS2 saving after an Open Library lookup adds the book…` | `AS2 saving after a lookup adds the book to the catalog` |
| AS3 typed title/author/year replaced | `BookFormDialog.test.tsx › ISBN lookup › AS3 replaces typed title, author and year…` | — |
| AS4 empty/invalid ISBN → no request, ISBN error | `BookFormDialog.test.tsx › ISBN lookup › AS4 ISBN "": …`, `AS4 ISBN "12345": …`, `AS4 an invalid ISBN clears an earlier lookup message` | `AS4 an invalid ISBN shows the ISBN error and sends no request` (`calls() === 0`) |
| AS5 not found message, fields kept, save by hand | `openLibrary.test.ts › lookupIsbn › AS5 resolves not-found for an empty object`; `useIsbnLookup.test.tsx › AS5 goes loading → not-found…`; `BookFormDialog.test.tsx › ISBN lookup › AS5 not found: message, typed values kept…` | `AS5 AS14 not found: message, then the book can be added by hand` (axe state 3) |
| AS6 network error + Try again, save by hand | `openLibrary.test.ts › lookupIsbn › AS6 resolves unreachable when fetch rejects`; `useIsbnLookup.test.tsx › AS6 goes loading → unreachable…`; `IsbnLookup.test.tsx › IsbnLookupStatus › AS6 AS13 shows Try again for unreachable…`; `BookFormDialog.test.tsx › ISBN lookup › AS6 FR-010 unreachable…` | `AS6 AS14 a network error shows the error and Try again; saving by hand still works` (axe state 2) |
| AS7 10 s timeout → same error | `openLibrary.test.ts › lookupIsbn › AS7 resolves unreachable after the 10 s timeout and clears its timer`, `does not time out before 10 s` | `AS7 a lookup with no answer after 10 seconds shows the error and Try again` (`page.clock`) |
| AS8 Try again succeeds, error gone | `useIsbnLookup.test.tsx › AS8 a second start() after unreachable that succeeds ends in filled`; `BookFormDialog.test.tsx › ISBN lookup › AS8 Try again fills the fields, removes the error and focuses the lookup button` | `AS8 Try again after a failure fills the fields and removes the error` |
| AS9 several authors joined ", " in order | `openLibrary.test.ts › lookupIsbn › AS9 joins several authors in order`; `toLookupDetails › trims the title, joins author names…` | — (320 px test also fills three authors) |
| AS10 missing authors/date/no 4-digit year → empty, no failure | `openLibrary.test.ts › toLookupDetails › AS10 leaves missing or wrongly typed values empty`, `lookupIsbn › AS10 resolves found with empty author and year…`; `BookFormDialog.test.tsx › ISBN lookup › AS10 a title-only record fills the title and clears typed author and year` | — |
| AS11 "July 2008" → 2008 | `openLibrary.test.ts › firstYear › AS11 …` (6 cases), `lookupIsbn › AS11 takes the year out of a text date` | — |
| AS12 duplicate ISBN blocks Save | `BookFormDialog.test.tsx › ISBN lookup › AS12 a looked-up ISBN already in the catalog is blocked on Save` | — |
| AS13 keyboard-only, focus in form, announcements | `IsbnLookup.test.tsx › IsbnLookupButton › AS13 R-08 while loading is aria-disabled, not disabled, keeps focus…`, `renders a native type=button…`; `IsbnLookupStatus › always renders one status region…`; `BookFormDialog.test.tsx › ISBN lookup › T020 FR-012 AS13 Try again keeps focus in the form while loading and when the retry fails again`, `T020 FR-012 Try again that ends in not found keeps focus on the lookup button` | `AS13 works with the keyboard only and keeps focus on the lookup button`; `T020 FR-012 AS13 Try again with the keyboard keeps focus in the form…` |
| AS14 axe clean with result / error | — | axe states 1–3 in the AS1, AS6 and AS5 tests above |

Edge cases: ISBN formatting / ISBN-10 with `X` (`openLibrary.test.ts › lookupIsbn › edge case ISBN
formatting: …` ×4; `BookFormDialog.test.tsx › ISBN lookup › edge case ISBN formatting: requests
without hyphens and keeps the field as typed`; e2e AS1 types the hyphenated form); unexpected answer
(`openLibrary.test.ts › lookupIsbn › resolves unreachable for …` ×6: 500, 404, non-JSON, array,
null, non-object record); repeated presses (`useIsbnLookup.test.tsx › edge case Repeated presses…`,
`BookFormDialog.test.tsx › ISBN lookup › edge case Repeated presses…`); previous message cleared
(`useIsbnLookup.test.tsx › edge case Previous message: …` ×2, `BookFormDialog.test.tsx › editing the
ISBN after a result clears the status`); ISBN changed / form closed mid-lookup
(`useIsbnLookup.test.tsx › FR-013 cancel() while loading…`, `FR-013 unmount while loading…`;
`BookFormDialog.test.tsx › FR-013 editing the ISBN while loading…`, `FR-013 closing the dialog while
loading…`); year that breaks a form rule (`BookFormDialog.test.tsx › edge case Year that breaks a form
rule…`); very long title at 320 px (e2e `edge case Very long title: …`). Also
`BookFormDialog.test.tsx › R-06 after a failed Save, a successful lookup clears the title and author
errors` and `the Edit dialog has no lookup button`.

Existing specs re-run (SC-006): all pass. One existing e2e test, `catalog-add.spec.ts › US2-AS1 adds a
book with the keyboard…`, gains one extra Tab (plus an assertion that it lands on the lookup button),
because FR-001/AS13 put the new button between ISBN and year in the tab order.

## Project Structure

### Documentation (this feature)

```text
specs/003-isbn-open-library-lookup/
├── plan.md                    # This file
├── research.md                # Phase 0: decisions R-01…R-11
├── data-model.md              # Phase 1: response shape, LookupDetails, LookupOutcome, LookupStatus
├── quickstart.md              # Phase 1: validation guide
├── contracts/
│   ├── lookup-ui.md           # UI contract: roles, names, copy, behaviour, layout, axe states
│   └── lookup-modules.md      # Module contract: openLibrary.ts, useIsbnLookup.ts, changed modules
├── checklists/requirements.md # From /speckit-specify
└── tasks.md                   # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── catalog/
│   ├── openLibrary.ts / openLibrary.test.ts       # NEW: lookupUrl, firstYear, toLookupDetails, lookupIsbn
│   └── useIsbnLookup.ts / useIsbnLookup.test.tsx  # NEW: status, start, cancel; abort on unmount
├── features/catalog/
│   ├── IsbnLookup.tsx / IsbnLookup.test.tsx       # NEW: lookup button, status region, Try again
│   ├── TextField.tsx                              # CHANGED: optional `action` beside the input
│   ├── BookFormDialog.tsx / BookFormDialog.test.tsx  # CHANGED: add-mode lookup wiring + tests
│   └── CatalogPage.test.tsx                       # CHANGED: + AS2 save-after-lookup test
└── test/setup.ts                                  # CHANGED: default fetch rejects (no real calls)
tests/
├── fixtures/open-library/                         # NEW: recorded answers
│   ├── clean-code.json  not-found.json  many-authors.json  sparse.json  text-date.json
└── e2e/
    ├── catalog-lookup.spec.ts                     # NEW: AS1, 2, 4–8, 13, 14, 320 px
    └── helpers/openLibrary.ts                     # NEW: mockOpenLibrary(page, handler) → call counter; abort by default
```

**Structure Decision**: Keep the single-project layout of features 001/002. Network + parsing logic
goes in `src/catalog/` beside the other pure modules and hooks; UI goes in `src/features/catalog/`,
tests colocated (existing Vitest `include` glob covers them). Fixtures live under `tests/fixtures/`
so both Vitest (via relative JSON import) and Playwright read the same recorded answers. One new
e2e spec for the single story.

## Complexity Tracking

No constitution violations; nothing to justify.

## Post-design notes

- Constitution re-check after Phase 1 passes on every row (table above).
- Risk: Open Library's response shape or CORS policy changes. Mitigation: the lookup degrades to
  "Couldn't reach Open Library." and manual entry (FR-010); quickstart §3–4 is the live check and
  fixture-refresh procedure.
- Risk: `page.clock.install()` also fakes `Date`, which the year rule reads. Mitigation: install it
  with the current real time and use it only in the timeout test.
- Risk: the modal `<dialog>` makes the page-level status region inert. Mitigation: the lookup has
  its own live region inside the dialog (R-07).
