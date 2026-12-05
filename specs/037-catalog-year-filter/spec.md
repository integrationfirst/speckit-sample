# Feature Specification: Filter the Catalog by Publication Year

**Feature Branch**: `037-catalog-year-filter`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Create the feature specification from GitHub story issue #37 (User Story 2 of #35 – Filter the catalog by publication year): as a library staff member, I want to filter the catalog list by publication year, choosing from the years the catalog's books actually have, so that I can find older or newer books quickly."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Filter the catalog by publication year (Priority: P1)

A library staff member looking at the catalog list wants to narrow it down to books published in a
range of years. They open the **Year** filter, which offers **From** and **To** choices listing
only the publication years that the catalog's books actually have, oldest to newest. They can pick
one end or both ends (both inclusive); the list immediately shows only the books inside that range.
Books whose year is unknown are hidden while a range is set, unless the staff member turns on
**Include books with unknown year**. The year filter works together with the existing title/author
search, and its options always reflect the current catalog as books are added, edited or deleted.

**Why this priority**: It is the only story in this feature. Finding older or newer books quickly
is the core value, and offering only years that exist means the staff member never picks a range
that returns nothing for lack of matching years.

**Independent Test**: Can be fully tested by loading the sample catalog, choosing From/To years and
checking which books remain listed, with and without search text and the unknown-year option. It
delivers value on its own: staff can narrow the catalog by year.

**Acceptance Scenarios**:

1. **Given** the sample catalog (books from 1994, 2008, 2017, 2018, 2019 and one book with an
   unknown year), **When** the staff member opens the From or To choices, **Then** the options are
   exactly 1994, 2008, 2017, 2018 and 2019, oldest first, and no other years are offered.
2. **Given** the sample catalog, **When** the staff member sets only From to 2008, **Then** the
   list shows the 2008, 2017, 2018 and 2019 books and nothing else.
3. **Given** the sample catalog, **When** the staff member sets only To to 2008, **Then** the list
   shows the 1994 and 2008 books and nothing else.
4. **Given** the sample catalog, **When** the staff member sets From to 2008 and To to 2017,
   **Then** the list shows exactly the 2008 and 2017 books.
5. **Given** a year range is set, **When** the list is shown, **Then** "The Mythical Man-Month"
   (unknown year) is hidden; **When** the staff member turns on **Include books with unknown
   year**, **Then** it is shown again alongside the books in the range.
6. **Given** no year range is set, **When** the list is shown, **Then** every book shows,
   including those with an unknown year.
7. **Given** From is set to 2017, **When** the staff member looks at the To options, **Then**
   1994 and 2008 are disabled and cannot be chosen; likewise, **Given** To is set to 2008,
   **Then** From options 2017, 2018 and 2019 are disabled.
8. **Given** a year range is set and search text is entered, **When** the list is shown, **Then**
   only books that match both the search text and the year range are listed.
9. **Given** the sample catalog, **When** a book's year is edited to a year not yet in the
   catalog (e.g. 2001), **Then** that year appears in the From and To options right away, in
   oldest-to-newest order.
10. **Given** From is set to 1994, **When** the only 1994 book is deleted, **Then** 1994
    disappears from the options and the From end of the range is cleared, while any selected To
    end is kept.
11. **Given** a catalog in which no book has a year, **When** the catalog list is shown, **Then**
    the Year filter is not shown.
12. **Given** a year range is set, **When** the list is shown, **Then** the remaining books keep
    the same order they had without the filter, and the stored catalog is unchanged after clearing
    the filter.
13. **Given** the catalog page at 320 px wide, **When** a staff member uses only the keyboard,
    **Then** they can reach and operate From, To and the unknown-year option, each control has a
    visible label, focus is visible, and an automated accessibility scan with a range set reports
    no violations.

---

### Edge Cases

- **Only one distinct year**: From and To both offer that single year; choosing it on either or
  both ends shows the books from that year.
- **Same year on both ends**: From = To is allowed and shows only books from that year.
- **Selected year disappears through an edit**: editing the only book of a selected year to another
  year (or to unknown) removes that year from the options and clears that end of the range, just
  as a delete does.
- **Both selected years disappear**: both ends are cleared and the list returns to showing every
  book.
- **Last dated book removed or made undated**: the Year filter disappears and any range is
  cleared, so every remaining book shows.
- **Include unknown year with no range set**: has no visible effect, because every book already
  shows when no range is set.
- **Year filter matches nothing combined with search**: the list shows the existing "no matching
  books" empty state used by the search, not an error.
- **Book added with a year outside the current range**: it appears in the options immediately but
  is not shown in the list until the range covers it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The catalog list MUST provide a **Year** filter with a **From** choice and a **To**
  choice, plus an empty ("any") selection for each end.
- **FR-002**: The From and To options MUST be exactly the distinct publication years present in the
  catalog's books, sorted oldest to newest; books with an unknown year contribute no option.
- **FR-003**: When only From is set, the list MUST show books whose year is greater than or equal
  to From; when only To is set, books whose year is less than or equal to To; when both are set,
  books whose year is within From–To inclusive.
- **FR-004**: The system MUST prevent an impossible range: To options earlier than the selected
  From, and From options later than the selected To, MUST be disabled and not selectable.
- **FR-005**: While at least one end of the range is set, books with an unknown year MUST be hidden
  unless **Include books with unknown year** is turned on, in which case they MUST be shown along
  with the books in the range.
- **FR-006**: When no end of the range is set, every book MUST be shown regardless of year and of
  the unknown-year option.
- **FR-007**: The year filter MUST combine with the existing title/author search so that a book is
  listed only when it matches both.
- **FR-008**: The year options MUST update immediately whenever a book is added, edited or deleted.
- **FR-009**: If a selected From or To year no longer exists among the catalog's books, that end of
  the range MUST be cleared automatically; the other end MUST be kept if its year still exists.
- **FR-010**: When no book in the catalog has a year, the Year filter MUST NOT be shown and no
  year range MUST be applied.
- **FR-011**: Filtering MUST NOT change the order of the listed books nor modify the stored
  catalog.
- **FR-012**: All Year filter controls MUST have visible labels, be fully operable by keyboard with
  visible focus, meet WCAG 2.1 AA, and work in a layout 320 px wide and up.
- **FR-013**: The year-range filtering rules (FR-002 to FR-006 and FR-009) MUST be expressed as
  pure logic, independent of the screen, so they can be verified by unit tests.

### Key Entities

- **Book**: an existing catalog entry; relevant attributes are title, author and publication year,
  where the year is either a whole year or unknown.
- **Year range filter**: the staff member's current selection — an optional From year, an optional
  To year, and whether books with an unknown year are included. It is view state only and is never
  stored with the catalog.
- **Year options**: the derived, ordered list of distinct years present in the current catalog.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the sample catalog, 100% of the acceptance scenarios above produce exactly the
  expected set of listed books.
- **SC-002**: A staff member can narrow the catalog to a year range in no more than 3 interactions
  (open filter, choose From, choose To) and sees the updated list immediately, with no page reload.
- **SC-003**: After any add, edit or delete, the year options match the catalog's distinct years
  with no manual refresh, in 100% of tested cases.
- **SC-004**: An impossible range (To earlier than From) can be produced in 0 of tested attempts,
  by mouse or keyboard.
- **SC-005**: The automated accessibility scan of the catalog page with a year range set reports 0
  violations, and the filter is fully usable at 320 px wide without horizontal scrolling.
- **SC-006**: The project's five quality gates (type checking, linting, unit tests, end-to-end
  tests, build) all pass.

## Assumptions

- The issue labels this story P2 within epic #35; in this feature it is the single story and is
  treated as P1. It does not depend on the subject filter story from #35.
- The existing title/author search from #12 and its empty state are reused unchanged; the year
  filter adds to it rather than replacing it.
- The year filter selection lives only for the current view and is not remembered across page
  reloads (no requirement to persist it).
- Both range ends start empty, so the default view shows every book; **Include books with unknown
  year** starts off.
- When a selected year is cleared automatically (FR-009), no separate notification is needed: the
  cleared control visibly returns to its empty selection.
- Per the story, the pure filtering logic is placed next to the existing catalog filtering logic
  (`filterBooks` in `src/catalog/catalog.ts`) and is unit tested; the UI behaviour and accessibility
  scan are covered by end-to-end tests.
- Publication years are whole years as already stored in the catalog; no new validation of years
  is introduced by this feature.
