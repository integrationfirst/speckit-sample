# Feature Specification: Library Management — Book Catalog

**Feature Branch**: `002-library-book-catalog`

**Created**: 2026-12-01

**Status**: Draft

**Input**: GitHub issue #12 "Library Management: book catalog" (https://github.com/integrationfirst/speckit-sample/issues/12), read from `.specify/issue-flow/12/issue.md`. Goal: turn the speckit-sample home page into a simple Library Management app in which library staff keep the book catalog in the browser: see every book, find one quickly, and add, edit or remove books. This first version covers the catalog only and builds on the foundation from feature `001-init-react-ts-tailwind` (issue #1).

## User Scenarios & Testing *(mandatory)*

The feature has one kind of user:

- **Library staff member**: a person who maintains the library's book catalog from a web browser, on a phone or a desktop, possibly using only a keyboard or assistive technology.

Each story below is delivered and verified on its own and builds on the stories before it.

### User Story 1 - Browse the book catalog (Priority: P1)

A staff member opens the app. The header shows the library app name, and the main area, where the welcome message used to be, lists every book in the catalog sorted by title. Each book shows its title, author, ISBN, publication year (when known) and number of copies. On the very first visit the catalog already contains a few sample books so the page is never blank. When the catalog has no books, a clear empty-state message says so. The catalog is kept in the browser, so whatever was there before a reload is still there after it.

**Why this priority**: Seeing the catalog is the foundation for every other action: search, add, edit and remove all act on this list. On its own it already replaces the placeholder home page with a useful, accessible view of the library's books.

**Independent Test**: Open the app in a browser with no stored data and confirm the sample books are listed, sorted by title, with all five details. Reload and confirm the same books are listed. Start from a stored empty catalog and confirm the empty-state message. Start from unreadable stored data and confirm the sample books are shown instead of an error.

**Acceptance Scenarios**:

1. **Given** a browser that has never opened the app, **When** the staff member opens it, **Then** the header shows the library app name, the footer is still present, and the main area lists the sample books sorted by title, each with title, author, ISBN, publication year and number of copies.
2. **Given** a catalog that has been stored in this browser, **When** the staff member reloads the page, **Then** the same books are listed in the same order.
3. **Given** a stored catalog that contains no books, **When** the staff member opens the app, **Then** an empty-state message explains that the catalog has no books, and the sample books are not added back.
4. **Given** stored catalog data that cannot be read, **When** the staff member opens the app, **Then** the app shows the sample books instead of failing.
5. **Given** a book without a publication year, **When** it is listed, **Then** its year is shown as not known rather than blank or as an error.

---

### User Story 2 - Add a book (Priority: P2)

A staff member chooses to add a book. A form opens with fields for title, author, ISBN, publication year and number of copies, and focus moves into the form. The staff member fills it in and saves. If anything is wrong, nothing is saved; each invalid field shows a clear message next to it, which is also announced to screen-reader users. Once the form is valid, saving closes the form, the new book appears in the list in its sorted position, focus returns to a sensible place, and the book is still there after a reload. The staff member can also cancel, which closes the form without saving anything.

**Why this priority**: Adding books is how the catalog grows beyond the samples, and the form and its validation rules are reused by editing. It is the first story that changes the catalog.

**Independent Test**: Add a valid book and confirm it appears in sorted position and survives a reload. Try to save with each kind of invalid input listed below and confirm the save is blocked with a message next to the right field. Cancel a partly filled form and confirm nothing changed.

**Acceptance Scenarios**:

1. **Given** the catalog page, **When** the staff member opens the add form, enters a valid title, author, ISBN, year and copies, and saves, **Then** the form closes, the book appears in the list in title order, and it is still listed after a reload.
2. **Given** the add form, **When** the staff member saves with the title or author missing (or only spaces), **Then** nothing is saved and the missing field shows a message that it is required.
3. **Given** the add form, **When** the staff member saves with an ISBN that is missing or is not a valid ISBN-10 or ISBN-13, **Then** nothing is saved and the ISBN field shows a message that the ISBN is not valid.
4. **Given** the add form, **When** the staff member saves with an ISBN that already belongs to a book in the catalog, **Then** nothing is saved and the ISBN field shows a message that a book with this ISBN already exists.
5. **Given** the add form, **When** the staff member saves with a publication year that is not 4 digits or is later than the current year, **Then** nothing is saved and the year field shows a message explaining the rule.
6. **Given** the add form, **When** the staff member saves with copies empty, 0, negative or not a whole number, **Then** nothing is saved and the copies field shows a message that copies must be a whole number of 1 or more.
7. **Given** the add form with several invalid fields, **When** the staff member saves, **Then** every invalid field shows its own message at the same time, and focus moves to the first invalid field.
8. **Given** a partly filled add form, **When** the staff member cancels (with the cancel button or the Escape key), **Then** the form closes, nothing is saved, and focus returns to the control that opened the form.

---

### User Story 3 - Search the catalog (Priority: P3)

A staff member types part of a title or an author's name in a search box above the list. The list narrows to matching books as they type, regardless of upper or lower case. If nothing matches, a "no results" message is shown. Clearing the search shows every book again.

**Why this priority**: Search makes a growing catalog usable, but the catalog is already usable for small collections without it, so it follows the stories that create and display books.

**Independent Test**: With the sample books listed, type part of one book's title in a different letter case and confirm only matching books remain. Type part of an author's name and confirm the same. Type text that matches nothing and confirm the "no results" message. Clear the search and confirm all books return.

**Acceptance Scenarios**:

1. **Given** the catalog with several books, **When** the staff member types part of a title, in any letter case, **Then** only books whose title or author contains that text are listed, still sorted by title, updating with each keystroke.
2. **Given** the catalog with several books, **When** the staff member types part of an author's name, **Then** only books whose title or author contains that text are listed.
3. **Given** a search that matches no book, **When** the list updates, **Then** a "no results" message is shown and announced to screen-reader users, distinct from the empty-catalog message.
4. **Given** an active search, **When** the staff member clears the search box, **Then** every book in the catalog is listed again.

---

### User Story 4 - Edit a book (Priority: P4)

A staff member chooses to edit a book in the list. The same form opens, already filled in with that book's details. The same rules apply as when adding. Saving a valid change updates the book in the list (re-sorted if the title changed) and keeps the change after a reload. Cancelling leaves the book unchanged.

**Why this priority**: Correcting mistakes and updating copy counts keeps the catalog accurate, but it matters only once books exist and can be found.

**Independent Test**: Edit a sample book's title and copies, save, and confirm the list shows the new values in the right sorted position and keeps them after a reload. Try to change its ISBN to another book's ISBN and confirm the save is blocked. Cancel an edit and confirm the book is unchanged.

**Acceptance Scenarios**:

1. **Given** a book in the list, **When** the staff member opens its edit form, **Then** the form shows that book's current title, author, ISBN, year and copies, and focus moves into the form.
2. **Given** the edit form, **When** the staff member changes details to valid values and saves, **Then** the form closes, the list shows the updated book in title order, and the update is still there after a reload.
3. **Given** the edit form, **When** the staff member saves without changing the ISBN, **Then** the book's own ISBN is not reported as a duplicate.
4. **Given** the edit form, **When** the staff member enters values that break any rule from User Story 2 (including another book's ISBN), **Then** nothing is saved and each invalid field shows its message.
5. **Given** the edit form with changes, **When** the staff member cancels, **Then** the form closes, the book is unchanged, and focus returns to that book's edit control.

---

### User Story 5 - Remove a book (Priority: P5)

A staff member chooses to remove a book. The app asks them to confirm, naming the book. If they confirm, the book disappears from the list and stays gone after a reload. If they cancel, nothing changes.

**Why this priority**: Removing withdrawn or mistaken entries completes catalog maintenance. It is the least frequent action and is destructive, so it comes last and always asks for confirmation.

**Independent Test**: Remove a sample book, confirm, and check that it is gone from the list and still gone after a reload. Start removing another book, cancel, and check it is still listed.

**Acceptance Scenarios**:

1. **Given** a book in the list, **When** the staff member chooses to remove it, **Then** a confirmation step opens that names the book, and focus moves into it.
2. **Given** the confirmation step, **When** the staff member confirms, **Then** the book is removed from the list, it is still gone after a reload, and focus moves to a sensible place in the list (such as the next book or the list heading).
3. **Given** the confirmation step, **When** the staff member cancels (with the cancel button or the Escape key), **Then** the book is still listed and focus returns to that book's remove control.
4. **Given** a catalog with one book, **When** the staff member removes it and confirms, **Then** the empty-state message is shown, and after a reload the catalog is still empty.

---

### Edge Cases

- **Whitespace-only text**: a title or author made only of spaces counts as missing. Leading and trailing spaces are trimmed before saving.
- **ISBN formatting**: hyphens and spaces in an ISBN are accepted and ignored when checking validity and uniqueness; an ISBN-10 may end in "X" (upper or lower case). An ISBN whose check digit is wrong is invalid.
- **Duplicate ISBN with different formatting**: "978-0-13-468599-1" and "9780134685991" count as the same ISBN.
- **Publication year boundaries**: the current year is allowed; next year is not. Values with fewer or more than 4 digits, or with non-digit characters, are invalid. An empty year is allowed.
- **Copies boundaries**: 1 is allowed; 0, negative numbers, decimals and non-numeric text are invalid.
- **Searching while the catalog changes**: when a book is added, edited or removed while a search is active, the list keeps applying the search, so a new or edited book appears only if it matches.
- **Search with surrounding spaces**: leading and trailing spaces in the search text are ignored; a search made only of spaces shows every book.
- **Sorting ties and case**: titles are sorted alphabetically without regard to letter case; books with the same title are ordered by author.
- **Long text**: long titles and author names wrap within the page and never cause horizontal scrolling at 320 px wide.
- **Partly damaged stored data**: if any part of the stored catalog cannot be read as valid books, the whole stored catalog is treated as unreadable and the sample books are shown.
- **Browser storage unavailable or full**: the app keeps working for the current visit without crashing; changes that cannot be stored are lost on reload.
- **Only one form or confirmation at a time**: while the add/edit form or the remove confirmation is open, the staff member cannot open a second one.

## Requirements *(mandatory)*

### Functional Requirements

**Page and catalog list**

- **FR-001**: The app MUST keep the existing header and footer, with the header showing the library app name, and MUST show the book catalog in the main area in place of the welcome message.
- **FR-002**: The catalog list MUST show, for each book, its title, author, ISBN, publication year (or an indication that it is not known) and number of copies.
- **FR-003**: The catalog list MUST be sorted by title, alphabetically and without regard to letter case, with ties ordered by author.
- **FR-004**: When the catalog contains no books, the app MUST show an empty-state message instead of the list.

**Persistence**

- **FR-005**: The app MUST store the catalog in the staff member's browser on this device so that it survives a page reload, and MUST store every successful add, edit and remove immediately.
- **FR-006**: When no catalog has been stored yet in the browser, the app MUST start with a set of sample books.
- **FR-007**: When a stored catalog exists but is empty, the app MUST show it as empty and MUST NOT add the sample books back.
- **FR-008**: When stored catalog data cannot be read, the app MUST show the sample books instead of failing.

**Search**

- **FR-009**: The app MUST provide a labelled search field that filters the list to books whose title or author contains the search text, without regard to letter case, updating as the staff member types.
- **FR-010**: When a search matches no books, the app MUST show a "no results" message that is announced to screen-reader users and is distinct from the empty-catalog message.
- **FR-011**: Clearing the search MUST show every book in the catalog again.

**Add and edit**

- **FR-012**: Staff members MUST be able to add a book through a form with fields for title, author, ISBN, publication year and number of copies.
- **FR-013**: Staff members MUST be able to edit any book through the same form, prefilled with the book's current details.
- **FR-014**: The form MUST enforce these rules on save:
  - Title: required (not empty after trimming spaces).
  - Author: required (not empty after trimming spaces).
  - ISBN: required; MUST be a valid ISBN-10 or ISBN-13 including its check digit, ignoring hyphens and spaces; MUST NOT match the ISBN of any other book in the catalog.
  - Publication year: optional; when given, MUST be exactly 4 digits and MUST NOT be later than the current year.
  - Copies: required; MUST be a whole number of 1 or more.
- **FR-015**: When the form is invalid, the app MUST save nothing, MUST show a specific message next to every invalid field, MUST make each message available to screen-reader users as part of that field's description, and MUST move focus to the first invalid field.
- **FR-016**: Staff members MUST be able to cancel the form, which MUST discard all unsaved input and leave the catalog unchanged.

**Remove**

- **FR-017**: Staff members MUST be able to remove any book, and the app MUST ask for confirmation, naming the book, before removing it.
- **FR-018**: Cancelling the confirmation MUST leave the book in the catalog.

**Accessibility and layout**

- **FR-019**: Every action (browse, search, open, fill, save and cancel the form, start, confirm and cancel removal) MUST be possible with the keyboard alone, with a visible focus indicator on every interactive element.
- **FR-020**: When the form or the remove confirmation opens, focus MUST move into it; when it closes, focus MUST move to a sensible place: the control that opened it after cancelling or after saving an edit, the newly added book or the add control after adding, and the next book or the list heading after removing. The Escape key MUST close the form or confirmation as a cancel.
- **FR-021**: The catalog page, with and without the form or confirmation open, MUST meet WCAG 2.1 AA and MUST be usable from 320 px wide to desktop widths without horizontal scrolling.

**Quality**

- **FR-022**: Each acceptance scenario in this specification MUST be covered by at least one automated test, and the page MUST pass an automated accessibility scan both with and without the form open, as required by the project constitution.

### Key Entities

- **Book**: one title held by the library. Attributes: title, author, ISBN (ISBN-10 or ISBN-13, unique within the catalog), publication year (optional) and number of copies (whole number, 1 or more). Each book also has a stable identity so that it can be edited or removed even if its details change.
- **Catalog**: the collection of all books kept in the staff member's browser. It is either not yet stored (first visit, shown as the sample books), stored (possibly empty), or unreadable (shown as the sample books).
- **Sample books**: a small, fixed set of real books with valid, distinct ISBNs used to seed the catalog on the first visit.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a first visit, a staff member sees a populated catalog with no setup step; after any add, edit or remove, 100% of the catalog content is the same after a reload.
- **SC-002**: A staff member can add a new valid book, from opening the form to seeing it in the list, in under 1 minute.
- **SC-003**: With a catalog of at least 200 books, the list visibly narrows to matching books within half a second of each keystroke in the search field.
- **SC-004**: 100% of the invalid inputs listed in the acceptance criteria (missing title, invalid ISBN, duplicate ISBN, future year, 0 copies) are blocked, each with a message next to the right field, and none of them changes the stored catalog.
- **SC-005**: Every action in the feature can be completed using only a keyboard, at 320 px wide and at desktop width, with no horizontal scrolling.
- **SC-006**: The automated accessibility scan reports zero violations on the catalog page, both with and without the form open.
- **SC-007**: Every acceptance scenario maps to at least one passing automated test, and all project quality checks (type check, lint, unit tests, end-to-end tests, build) pass.

## Assumptions

- The app is used by one staff member per browser; there are no accounts, roles or sign-in, and data is not shared between browsers or devices (all out of scope per the issue).
- "A few sample books" means about five well-known books with valid, distinct ISBNs, at least one of which has no publication year, so that the "year not known" display is exercised.
- The library app name shown in the header is a plain product name such as "Library Catalog"; the exact wording can be settled during planning without changing behavior.
- Publication years earlier than 1000 are not supported, since the rule is "4 digits"; "not in the future" uses the current year on the staff member's device.
- There is no upper limit on the number of copies beyond being a whole number of 1 or more.
- An ISBN-10 and the ISBN-13 that represents the same book are treated as different ISBNs for the uniqueness rule; only identical ISBNs (after ignoring hyphens and spaces) count as duplicates. ISBNs are shown as the staff member entered them.
- Validation runs when the staff member saves; messages for a field may also update as the staff member corrects it, but nothing is saved until the whole form is valid.
- The add and edit form and the remove confirmation appear on the same page (for example as a dialog or an inline panel); there is no routing or second page.
- Out of scope for this feature: members, loans, due dates and overdue tracking; any backend or API; import and export; authentication or roles; routing or multiple pages; book covers and images, categories and tags; and pagination.
- Depends on feature `001-init-react-ts-tailwind` for the app shell (header, main area, footer), the project commands and the automated test and accessibility tooling.
- Automated tests follow the project constitution: unit and component tests cover the list, search, form validation, add, edit and remove; end-to-end tests cover adding, searching, editing, removing and persistence across a reload, plus the accessibility scan.
