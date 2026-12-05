# Feature Specification: Filter the Catalog by Subject

**Feature Branch**: `036-catalog-subject-filter`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "GitHub story issue #36 — User Story 1 - Filter the catalog by subject (Priority: P1), part of #35 (source: .specify/issue-flow/36/issue.md)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Filter the catalog by subject (Priority: P1) 🎯 MVP

As a library staff member, I want to filter the catalog list by subject, choosing from the subjects the catalog's books actually have, so that I can quickly see every book on a topic.

A **Subject** filter sits next to the existing title/author search field. It offers every subject found on the catalog's books (the subjects saved when a book was looked up or refreshed from Open Library), sorted A–Z, each with the number of books that have it, for example "Software engineering (3)". Staff select one or more subjects and the list narrows to the books that have any of them; together with the search text, a book must match both. The options stay in step with the catalog as books are added, edited, refreshed or deleted. When no book has any subject, the filter is hidden and a short hint explains that subjects come from looking a book up on Open Library.

**Why this priority**: It is the only story in this issue and the MVP of the "browse by subject" epic (#35): without it, staff cannot see all books on a topic without scanning the whole list.

**Independent Test**: Can be fully tested by loading a catalog containing looked-up books with known subjects, selecting subjects (alone and combined with search text), and checking the visible books, option labels and counts; and by loading a catalog with only the sample books to check that the filter is hidden and the hint is shown.

**Acceptance Scenarios**:

1. **Given** a catalog with looked-up books that have subjects, **When** staff open the Subject filter, **Then** it lists exactly the subjects found on those books, sorted A–Z, each with the correct count of books that have it.
2. **Given** the Subject filter with several options, **When** staff select two subjects, **Then** the list shows exactly the books that have either of them, still in title-then-author order.
3. **Given** two subjects are selected, **When** staff clear the selection, **Then** every book in the catalog is shown again.
4. **Given** one book with the subject "Software engineering" and another with "software engineering " (different case and a trailing space), **When** staff open the Subject filter, **Then** they appear as a single option with a count of 2.
5. **Given** subject spellings that differ only in case or surrounding spaces, **When** the option is shown, **Then** its label is the spelling used by the most books, and on a tie the spelling that comes first A–Z.
6. **Given** the catalog list with the Subject filter, **When** staff add a looked-up book with a subject no other book has, **Then** that subject appears as an option immediately, without reloading the page.
7. **Given** a subject is selected and only one book has it, **When** staff delete that book (or edit/refresh it so it no longer has the subject), **Then** that option disappears and is no longer selected, and the list shows the books matching the remaining selection (or all books if none remains).
8. **Given** a catalog containing only the sample books (or only books entered by hand), **When** staff view the catalog list, **Then** the Subject filter is not shown and a short hint says that subjects come from looking a book up on Open Library.
9. **Given** search text is entered and a subject is selected, **When** the list updates, **Then** it shows only books that match the search text and have a selected subject.
10. **Given** a keyboard-only user, **When** they open the Subject filter and select and clear options, **Then** every step works with the keyboard alone, every control has a visible label, focus is visible, and an automated accessibility scan finds no violations with the filter open and options selected.
11. **Given** a 320 px wide screen, **When** staff use the Subject filter and search together, **Then** the layout remains usable without horizontal scrolling or overlapping controls.

---

### Edge Cases

- No book has subjects (sample books, hand-entered books, or an empty catalog): the filter is hidden and the hint is shown; the list behaves exactly as before.
- Some books have subjects and others do not: books without subjects are shown when no subject is selected and are hidden whenever at least one subject is selected, since they can never match a selected subject.
- A selected subject's last book is deleted, edited or refreshed so it no longer has that subject: the option and its selection are removed; if it was the only selection, all books (subject to the search text) are shown.
- The last book with any subject is removed: the filter disappears, any selection is dropped and the hint is shown.
- A single book lists the same subject twice with different spelling (e.g. "History" and "history "): it counts once for that option.
- A subject value that is empty or only spaces: it is ignored and never becomes an option.
- Search text plus selection matches no book: the existing "no matching books" empty state is shown.
- Very long subject names or many subjects: labels remain readable and the control remains usable at 320 px.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The catalog list MUST show a **Subject** filter next to the title/author search field whenever at least one book in the catalog has at least one subject.
- **FR-002**: The filter's options MUST be exactly the distinct subjects found on the catalog's books, sorted A–Z (case-insensitive), each labelled with the subject and the number of books that have it, e.g. "Software engineering (3)".
- **FR-003**: Subjects that differ only in letter case or leading/trailing spaces MUST be treated as one option; its label MUST be the spelling used by the most books, and on a tie the spelling that sorts first A–Z. A book MUST count at most once per option.
- **FR-004**: Empty or whitespace-only subjects MUST be ignored.
- **FR-005**: Staff MUST be able to select one or more subjects and clear the selection. With one or more selected, the list MUST show only books that have **any** of the selected subjects (matching case- and space-insensitively); with none selected, subject filtering MUST not restrict the list.
- **FR-006**: The subject filter MUST combine with the existing title/author search: a book is shown only if it matches both.
- **FR-007**: The options and counts MUST update immediately when a book is added, edited, refreshed from Open Library or deleted. When no remaining book has a selected subject, that option MUST disappear and be removed from the selection.
- **FR-008**: When no book in the catalog has any subject, the filter MUST NOT be shown, and a short hint MUST explain that subjects come from looking a book up on Open Library.
- **FR-009**: Filtering MUST NOT change the list's sort order (title, then author) and MUST NOT change the stored catalog.
- **FR-010**: The filter MUST be fully operable with the keyboard alone, every control MUST have a visible label, focus MUST be visible, and the page MUST pass an automated accessibility scan with the filter open and options selected.
- **FR-011**: The filter MUST work in layouts from 320 px wide upward.
- **FR-012**: The logic that derives subject options and applies the subject filter MUST be pure and unit-tested, kept alongside the existing catalog filtering logic; no test may contact the real Open Library.
- **FR-013**: All five project quality-gate checks (type check, lint, unit tests, end-to-end tests, build) MUST pass.

### Key Entities *(include if feature involves data)*

- **Book**: an entry in the catalog. May carry a list of subjects saved from an Open Library lookup or refresh; sample and hand-entered books have none.
- **Subject option**: a derived, non-stored grouping of equivalent subject spellings across books — a display label, a normalised key (case- and space-insensitive) and the count of books that have it.
- **Subject selection**: the set of options the staff member has currently chosen; held only for the current view, never stored with the catalog.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staff can narrow the catalog to all books on a chosen topic in 3 interactions or fewer from the catalog list.
- **SC-002**: For any catalog, 100% of the listed options and counts match a manual tally of the books' subjects (after merging case/space variants), verified by automated tests.
- **SC-003**: After a book is added, edited, refreshed or deleted, the filter options reflect the change without a page reload, in the same interaction.
- **SC-004**: 0 automated accessibility violations with the filter open and options selected, and every filter action can be completed with the keyboard alone.
- **SC-005**: The filter and list remain usable at 320 px width with no horizontal scrolling.
- **SC-006**: Every acceptance scenario above maps to at least one automated test, and all five quality-gate checks pass.

## Assumptions

- Subjects are those already stored on books by the Open Library lookup (#17) and refresh (#19) features; this story adds no new data collection and needs no network access.
- "Sorted A–Z" means case-insensitive alphabetical order of the option labels.
- Subject matching for filtering uses the same case- and space-insensitive equivalence as option grouping.
- The subject selection is not remembered across page reloads; it resets with the view (the stored catalog is never changed).
- The control type (e.g. a list of checkboxes in a disclosure, or a multi-select) is a design decision for planning, provided it meets the keyboard, labelling and 320 px requirements.
- The existing "no matching books" empty state from the search feature (#12) is reused when the combined search and subject filter match nothing.
- No other story in epic #35 is needed first.
