# Research: Filter the Catalog by Subject

**Feature**: `specs/036-catalog-subject-filter` | **Date**: 2026-12-04

The spec has no open clarifications. The decisions below settle the design questions that the
spec left to planning (control type, normalisation details, selection lifecycle, placement).

## R-01 Control type: native `<details>` disclosure with a checkbox group

- **Decision**: A `<details>` element whose `<summary>` reads **Subject** (plus "· N selected" when
  anything is selected) and whose panel holds a `<fieldset>` of native checkboxes, one per option,
  each labelled e.g. "Software engineering (3)", followed by a **Clear subjects** button.
- **Rationale**: Native elements give keyboard operation for free (Enter/Space on the summary,
  Tab between checkboxes, Space to toggle), each checkbox has a visible `<label>`, and axe
  understands them. No focus trapping or ARIA widget pattern to hand-roll. Zero dependencies.
- **Alternatives considered**: `<select multiple>` (poor discoverability, Ctrl/Cmd-click needed to
  pick several, awkward on touch and at 320 px); an ARIA listbox/combobox (much more code and
  keyboard handling to get right, Principle V); a library such as Headless UI or react-select (new
  runtime dependency not justified for one control); always-visible checkbox list (pushes the book
  list far down when there are many subjects).

## R-02 Placement and responsive layout

- **Decision**: The filter sits in the existing toolbar row between the search field and **Add
  book** (`flex-col` below `sm`, `sm:flex-row sm:items-end` from `sm`). Below `sm` the panel opens in
  normal flow (full width). From `sm` the panel is positioned under the summary (`sm:absolute
  sm:right-0 sm:z-10`) with a fixed width capped to the viewport, so opening it does not shift the
  toolbar. The panel's option list scrolls vertically (`max-h-64 overflow-y-auto`); labels wrap
  (`break-words`), so long names never cause horizontal scrolling.
- **Rationale**: Satisfies "next to the search field" (FR-001) and 320 px (FR-011, SC-005) with
  Tailwind utilities only. The scrollable list contains focusable checkboxes, so axe's
  `scrollable-region-focusable` rule is met.
- **Alternatives considered**: a second row under the search field (less "next to"); a full-screen
  sheet on mobile (more code, no requirement).

## R-03 Normalised subject key

- **Decision**: `subjectKey(s) = s.trim().toLocaleLowerCase("en")`. A key of `""` means the subject
  is blank and is ignored (FR-004). Internal whitespace is not collapsed.
- **Rationale**: Exactly the equivalence the spec defines (case + leading/trailing spaces) and the
  same lower-casing the title/author search already uses (`filterBooks`). Used for both grouping
  (FR-003) and matching (FR-005), as the spec's assumptions require.
- **Alternatives considered**: collapsing internal spaces or Unicode normalisation (not asked for;
  YAGNI); `Intl.Collator` equality (not a usable map key).

## R-04 Option label and ordering

- **Decision**: For each key, every book votes once for each distinct *trimmed* spelling it carries
  for that key. The label is the spelling with the most votes; ties go to the spelling that sorts
  first with the catalog's existing collator (`Intl.Collator("en", { sensitivity: "base" })`), and,
  if the collator calls them equal (e.g. "History" vs "history"), to the lower UTF-16 code-unit
  order so the result is deterministic ("History" before "history"). The book count is the number of
  books with at least one subject of that key (a book counts once, FR-003). Options are sorted by
  label with the same collator, then by key.
- **Rationale**: Matches FR-002/FR-003 and acceptance scenarios 4–5; reuses the collator that
  `sortBooks` already uses so "A–Z" is consistent across the page. Labels are trimmed so a trailing
  space never shows.
- **Alternatives considered**: label = first spelling seen (order-dependent, violates FR-003);
  label = lower-case key (loses the source capitalisation).

## R-05 Where the pure logic lives

- **Decision**: Add `subjectKey`, `subjectOptions`, `filterBySubjects` and `keepAvailable` to
  `src/catalog/catalog.ts`, next to `sortBooks` and `filterBooks`, with tests in
  `src/catalog/catalog.test.ts`.
- **Rationale**: FR-012 asks for pure, unit-tested logic kept alongside the existing filtering
  logic; the file stays small (four short functions added).
- **Alternatives considered**: a new `subjects.ts` module (also acceptable, but splits one concern
  across two files for little gain).

## R-06 Selection state and pruning

- **Decision**: `CatalogPage` holds `selectedSubjects: readonly string[]` (keys) in local state.
  Options are derived from `books` on every render. When `books` changes, the page prunes keys that
  no longer have an option, using React's "adjust state while rendering" pattern: keep the
  previously seen `books` array in state and, when it differs, set both the new snapshot and
  `keepAvailable(selected, options)` during render. The list is filtered with the pruned selection.
- **Rationale**: FR-007 needs the stale key *removed*, not just ignored, so a subject that later
  reappears is not silently re-selected. The render-time adjustment applies in the same render as
  the catalog change (SC-003) without an effect (avoids `react-hooks/set-state-in-effect`), and it
  covers add, edit, refresh and delete uniformly. State stays local (Principle V); nothing is stored
  (FR-009).
- **Alternatives considered**: `useEffect` pruning (extra render with stale data; flagged by the
  React Hooks lint rules); pruning inside each handler (must recompute the next catalog outside
  `useCatalog`, easy to miss one path); deriving only (stale key would re-select a reappearing
  subject). Fallback if lint rejects the render-time pattern: make `useCatalog` mutators return the
  next `books` and prune in the page's add/edit/remove handlers with the same pure `keepAvailable`.

## R-07 Combining with search and sort

- **Decision**: Visible list = `filterBySubjects(filterBooks(sortBooks(books), query), selected)`.
  Both filters preserve input order, so the title-then-author order is kept (FR-009). An empty
  selection keeps every book (FR-005); books without subjects never match a non-empty selection.
- **Rationale**: Pure composition; each filter tested independently plus one combined test.

## R-08 Empty state and hint

- **Decision**: When `subjectOptions(books)` is empty the filter is not rendered and the toolbar
  shows the hint "Subjects come from looking a book up on Open Library." (`text-sm text-slate-600`)
  under the search field. The existing no-results status line is reused; when one or more subjects
  are selected its text becomes "No books match “{query}” in the selected subjects." and is otherwise
  unchanged ("No books match “{query}”.").
- **Rationale**: FR-008 and the spec's assumption that #12's empty state is reused. The suffix keeps
  the message truthful when the text matches books outside the selected subjects. Because the
  selection is pruned to subjects that still exist, a non-empty selection with an empty query always
  matches at least one book, so the message only ever appears with search text.

## R-09 Accessibility details

- **Decision**: Summary text is the visible label ("Subject"); the fieldset has a visually hidden
  legend "Filter by subject" so the checkbox group has a name. All focusable elements use the
  project's `focus-visible:outline-2 … outline-blue-700` classes. **Clear subjects** is rendered only
  while something is selected; pressing it clears the selection and moves focus to the summary so
  focus is never lost. The selected count in the summary ("· 2 selected") gives non-visual feedback
  on the closed control.
- **Rationale**: FR-010/SC-004 with native semantics; matches focus-handling conventions from
  earlier features (focus never lands on a removed element).

## R-10 Test strategy (no real network)

- **Decision**:
  - Unit (`catalog.test.ts`): options, grouping, labels and ties, counts, blank subjects, sort,
    filtering (any-of), pruning, composition with search.
  - Component (`SubjectFilter.test.tsx`): renders options, toggling, clear, summary count, focus
    after clear, keyboard-reachable controls.
  - Page (`CatalogPage.test.tsx`): hidden + hint with sample books; options update on add / edit /
    refresh / delete; selection pruned; combined search; no-results text. Uses the existing
    `fetch` injection with `full-details.json` / `clean-code.json` for the looked-up add and refresh.
  - E2E (`tests/e2e/catalog-subject-filter.spec.ts`): seeded v2 catalog (`seedCatalogV2`), selection
    and clearing, add via a mocked lookup (`mockOpenLibrary` + `full-details`), delete pruning,
    keyboard-only flow, axe with the panel open and options selected, 320 px no horizontal scroll,
    sample-only hint.
- **Rationale**: Principle II; FR-012 (no real Open Library).
