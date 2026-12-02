# Feature Specification: Show the Cover and Extra Book Details

**Feature Branch**: `main` (no feature branch created; spec directory `specs/004-book-cover-details`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: GitHub story issue #17 (part of epic #15): "User Story 2 - Show the cover and extra details", read from `.specify/issue-flow/17/issue.md`. The issue labels the story P2 within the epic; this specification holds that single story as its P1.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Show the cover and extra details (Priority: P1) 🎯 MVP

A library staff member browsing the catalog wants to recognise books at a glance and answer questions about them. When a book is looked up on Open Library (feature 003, issue #16) and then saved, the app also keeps the book's subtitle, publisher(s), publish date, number of pages, up to 5 subjects, a reference to its cover, and a link to its Open Library page. In the catalog list, every book shows a small cover. A book with no cover, including any book entered by hand, shows a neutral placeholder instead. Each book has a **Details** button that opens a details view with a larger cover, the title and subtitle, all authors, publisher(s), publish date, pages, subjects, ISBN, number of copies and a "View on Open Library" link. A book entered by hand shows only the details it has. Wherever Open Library data is shown, a "Data from Open Library" credit links to Open Library. Catalogs already saved by earlier versions of the app load with every book intact and are upgraded to the new format the next time they are saved.

**Why this priority**: This is the only story in this specification. Covers make books quick to recognise in the list, and the extra details let staff answer questions (publisher, pages, subjects) without leaving the app. It builds directly on the lookup from issue #16.

**Independent Test**: With Open Library replaced by recorded answers and cover images replaced by local test images, look up and save `9780132350884`. Confirm its small cover appears in the list, open **Details** and confirm every field listed below is shown, then reload and confirm all of it is still there. Add a book by hand and confirm it shows the placeholder and only its own fields. Seed a catalog saved in the earlier format, reload, and confirm every book is listed, then make a change and confirm the catalog is now saved in the new format.

**Acceptance Scenarios**:

1. **Given** a book looked up on Open Library whose record has a subtitle, publishers, publish date, number of pages, subjects, a cover and an Open Library page, **When** the staff member saves it, **Then** the book is stored with Subtitle, Publisher (all publisher names joined by ", "), Publish date (exactly as given, for example "July 2008"), Pages, Subjects (the first 5, in the order given), a Cover reference and an Open Library link, alongside its existing title, author, ISBN, year and copies.
2. **Given** a saved looked-up book with a cover, **When** the catalog list is shown, **Then** the book shows its small cover image with the alt text "Cover of <title>".
3. **Given** a saved looked-up book, **When** the staff member chooses its **Details** button, **Then** a details view opens showing the medium cover, title and subtitle, all authors, publisher(s), publish date, pages, subjects, ISBN, copies and a "View on Open Library" link to the book's Open Library page.
4. **Given** a saved looked-up book with all of its extra details, **When** the page is reloaded, **Then** the cover still appears in the list and the details view still shows every field from scenario 3.
5. **Given** a book with no cover (including a book entered by hand), **When** the catalog list is shown, **Then** the book shows a neutral placeholder that is ignored by screen readers, and no broken image is shown.
6. **Given** a book whose cover image fails to load, **When** the list or the details view is shown, **Then** the placeholder is shown in place of the cover and no broken image is shown.
7. **Given** a book entered by hand, **When** the staff member opens its details view, **Then** only the fields the book has are shown (title, author, ISBN, year if any, copies), with no empty labels, no "View on Open Library" link and no Open Library credit.
8. **Given** the list or details view shows data from Open Library, **When** the staff member looks at it, **Then** a "Data from Open Library" credit that links to openlibrary.org is visible.
9. **Given** a catalog saved in the earlier (version 1) format in the browser, **When** the app loads after the upgrade, **Then** every stored book is listed with all its details intact and placeholders for covers, and the catalog is not treated as unreadable.
10. **Given** a version 1 catalog that has just loaded, **When** the staff member makes its first change (add, edit or remove), **Then** the catalog is saved in the new (version 2) format with every book kept.
11. **Given** the catalog list, **When** the staff member uses only the keyboard to reach a **Details** button and open it, **Then** the details view opens and focus moves into it; **When** they close it with its close button or the Escape key, **Then** the view closes and focus returns to the **Details** button that opened it.
12. **Given** a screen 320 px wide, **When** the list with covers is shown and when the details view is open, **Then** there is no horizontal scrolling.
13. **Given** the list with covers, and the details view open, **When** an automated accessibility scan runs on each, **Then** it reports no violations.

### Edge Cases

- **Missing extra fields**: a looked-up record that lacks any of subtitle, publishers, publish date, pages, subjects, cover or Open Library page is saved with only the fields it has. The details view leaves the missing ones out, and the app does not fail.
- **More than 5 subjects**: only the first 5 subjects, in the order Open Library gives them, are kept.
- **No cover in the record**: the book is treated as having no cover and shows the placeholder.
- **Cover image fails in the details view only**: the placeholder replaces the medium cover in the details view, even if the small cover loaded in the list.
- **ISBN changed after a lookup**: if the staff member changes the ISBN in the add form after a successful lookup and before saving, the extra details from that lookup are not saved with the book.
- **Editing a looked-up book**: editing a book's title, author, ISBN, year or copies keeps its stored extra details unchanged.
- **Version 1 catalog left unchanged**: a version 1 catalog that is loaded but never changed keeps loading correctly on every visit.
- **Unreadable stored data**: stored data that is neither a readable version 1 nor version 2 catalog is still handled by the existing unreadable-data rule (sample books are shown).
- **Long values**: a long subtitle, many publishers or long subject names wrap within the list and details view, with no horizontal scrolling at 320 px.
- **Image storage**: only the cover reference is stored, never the image itself, so stored data stays small.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a book is looked up and then saved, the system MUST also store these optional details from the Open Library record, when present:
  - Subtitle.
  - Publisher: all publisher names, in the order given, joined by ", ".
  - Publish date: exactly as given, as text (for example "July 2008").
  - Pages: the number of pages.
  - Subjects: up to the first 5 subject names, in the order given.
  - Cover reference: the cover identifier (or its address) only, never the image.
  - Open Library link: the address of the book's page on openlibrary.org.
- **FR-002**: Extra details MUST be stored only for the ISBN they were looked up for; if the ISBN in the add form is changed after the lookup, the extra details from that lookup MUST NOT be saved.
- **FR-003**: Editing a book MUST keep its stored extra details unchanged.
- **FR-004**: The catalog list MUST show a small cover for each book that has a cover reference, with alt text "Cover of <title>".
- **FR-005**: A book with no cover reference, and any book whose cover image fails to load, MUST show a neutral placeholder in its place; the placeholder MUST be decorative (ignored by screen readers) and no broken image MUST be shown.
- **FR-006**: Each book in the list MUST have a **Details** button that opens a details view of that book.
- **FR-007**: The details view MUST show the medium cover (or the placeholder), title, subtitle, all authors, publisher(s), publish date, pages, subjects, ISBN, number of copies and a "View on Open Library" link, leaving out any field the book does not have.
- **FR-008**: Wherever data from Open Library is shown (the list when it contains Open Library covers, and the details view of a looked-up book), a "Data from Open Library" credit linking to openlibrary.org MUST be visible.
- **FR-009**: The stored catalog MUST move from version 1 to version 2, in which all new fields are optional.
- **FR-010**: A catalog stored as version 1 MUST load with every book and all of its existing details intact, MUST NOT be treated as unreadable, and MUST be saved as version 2 at the first change.
- **FR-011**: The details view MUST be openable and closable with the keyboard alone. Focus MUST move into it when it opens and return to the **Details** button that opened it when it closes, and the Escape key MUST close it.
- **FR-012**: The list with covers and the details view MUST meet WCAG 2.1 AA and MUST NOT scroll horizontally at 320 px wide.
- **FR-013**: Each acceptance scenario MUST be covered by at least one automated test. Automated tests MUST NOT load real cover images or contact Open Library; those requests MUST be intercepted. The list with covers and the open details view MUST each pass an automated accessibility scan.

### Key Entities

- **Book** (extended from features 002 and 003): title, author, ISBN, publication year (optional), number of copies, plus new optional details: subtitle, publisher, publish date (text), pages, subjects (up to 5), cover reference and Open Library link. Books entered by hand have none of the new details.
- **Catalog** (extended): the collection of books kept in the staff member's browser, now marked with a format version. Version 1 holds books without extra details; version 2 allows the optional extra details. Version 1 catalogs are upgraded to version 2, never discarded.
- **Cover**: an image of the book's front, identified by the stored cover reference and fetched from Open Library at a small size for the list and a medium size for the details view. It is never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a looked-up book is saved, 100% of the extra details present in its Open Library record (within the limits above) are shown in its details view, and all of them are still shown after a reload.
- **SC-002**: 100% of books without a usable cover (no cover, entered by hand, or image failed to load) show the placeholder, and no broken image is ever visible.
- **SC-003**: A catalog saved in version 1 format loads with 100% of its books intact after the upgrade, and the first change saves it as version 2.
- **SC-004**: A staff member can open and close any book's details using only the keyboard, and focus returns to the same **Details** button every time.
- **SC-005**: There is no horizontal scrolling at 320 px wide, and the accessibility scan reports zero violations on the list with covers and on the open details view.
- **SC-006**: All existing catalog behaviour (list, search, add, edit, remove, validation, lookup) keeps working unchanged, and all five quality-gate checks pass.

## Assumptions

- Covers are shown from Open Library's public covers service by cover identifier: the small size in the list and the medium size in the details view. The staff member's browser loads them directly; no server of our own is placed between them.
- The book's Open Library link is formed from the record's own page key on openlibrary.org.
- The details view is a modal dialog over the list with a visible close button; closing it changes nothing in the catalog.
- The "Data from Open Library" credit is shown once per view (once on the list when any book shows an Open Library cover, and once in the details view of a looked-up book), not once per book.
- Extra details are read-only in this story: the edit form does not show or change them, and there is no way to look up details again for an existing book.
- Search keeps matching the same fields as before (it does not search the new details).
- No new runtime library is added for this feature.
- This story depends on issue #16 (feature 003), which supplies the looked-up record, and builds on the catalog, its storage and its unreadable-data rule from feature 002 (issue #12).
