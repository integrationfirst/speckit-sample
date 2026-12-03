# Feature Specification: Refresh an Existing Book from Open Library

**Feature Branch**: `story/19` (spec directory `specs/019-refresh-book-details`)

**Created**: 2026-12-03

**Status**: Draft

**Input**: GitHub story issue #19 (part of epic #15): "User Story 4 - Refresh an existing book from Open Library", read from `.specify/issue-flow/19/issue.md`. The issue labels the story P4 within the epic; this specification holds that single story as its P1.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Refresh an existing book from Open Library (Priority: P1) 🎯 MVP

A library staff member wants books that are already in the catalog, including the sample books, to show covers and full details too, not only books added after the Open Library lookup existed. They open the edit form of an existing book. Next to its ISBN field is the same **Look up on Open Library** button as on the add form, and it looks up the book's current ISBN. A successful lookup fills in title, author(s) and year exactly as the add-form lookup does (feature 003, issue #16), and also brings in the extra details from feature 004 (issue #17): cover, subtitle, publisher, publish date, pages, subjects and Open Library link. The ISBN stays exactly as typed and the number of copies is never changed. Nothing is saved yet: the staff member reviews the form and chooses **Save** to keep the refreshed book, or **Cancel** to leave the book exactly as it was. After **Save**, the cover and details appear in the list and the details view and survive a reload. If the lookup fails or finds nothing, the book is left unchanged and the same messages as on the add form are shown.

**Why this priority**: This is the only story in this specification. Without it, only newly added books benefit from Open Library data; the existing catalog (including the sample books) would stay without covers and details forever.

**Independent Test**: With Open Library replaced by recorded answers and cover images replaced by local test images, open the edit form of the sample book "Clean Code" (ISBN `9780132350884`), choose **Look up on Open Library** and then **Save**. Confirm its cover appears in the list, the details view shows the extra details, and both remain after a reload, while its ISBN and copies are unchanged. Repeat and choose **Cancel** instead, and confirm the book is unchanged. Repeat with not-found and network-failure answers and confirm the add-form messages appear and the book is unchanged.

**Acceptance Scenarios**:

1. **Given** the catalog with the sample book "Clean Code" (no cover or extra details), **When** the staff member opens its edit form, **Then** a **Look up on Open Library** button is shown next to the ISBN field, as on the add form.
2. **Given** the edit form of "Clean Code", **When** the staff member chooses **Look up on Open Library**, **Then** Title, Author and Year are filled in from Open Library exactly as on the add form, "Details filled in from Open Library" is announced, and the catalog is not yet changed.
3. **Given** a successful lookup in the edit form of "Clean Code", **When** the staff member chooses **Save**, **Then** the book shows its small cover in the list, its details view shows the cover, subtitle, publisher, publish date, pages, subjects and "View on Open Library" link, and all of these are still shown after a reload.
4. **Given** the edit form of a book with a given ISBN and number of copies, **When** a lookup succeeds and the staff member chooses **Save**, **Then** the ISBN (exactly as typed) and the number of copies are unchanged.
5. **Given** a successful lookup in the edit form, **When** the staff member chooses **Cancel**, **Then** the book is exactly as it was before the edit form was opened (title, author, year, ISBN, copies and any existing cover and extra details), including after a reload.
6. **Given** the edit form of a book, **When** the lookup finds no record, **Then** "No book found for this ISBN on Open Library. You can enter the details yourself." is shown and announced, and every field and the stored book are unchanged.
7. **Given** the edit form of a book, **When** Open Library cannot be reached or does not answer within about 10 seconds, **Then** "Couldn't reach Open Library." is shown and announced with a **Try again** button, and every field and the stored book are unchanged.
8. **Given** the edit form of a book whose ISBN is empty or not valid, **When** the staff member chooses **Look up on Open Library**, **Then** no request is sent to Open Library and the existing "ISBN is not valid" message is shown.
9. **Given** the edit form of a book after a successful lookup, **When** the staff member chooses **Save**, **Then** the duplicate-ISBN rule ignores the book's own ISBN, so the save succeeds; and if the ISBN has been changed to one that belongs to another book, the existing duplicate-ISBN message is shown and nothing is saved.
10. **Given** the edit form of a book, **When** the staff member uses only the keyboard to reach the lookup button, start a lookup, read the result and choose **Save** or **Cancel**, **Then** every step works without a mouse, focus stays in the form during the lookup, and the status is announced to screen-reader users.
11. **Given** the edit form showing a lookup result, **When** an automated accessibility scan runs, **Then** it reports no violations.

### Edge Cases

- **Book already has extra details**: a successful lookup followed by **Save** replaces the book's cover and extra details with those from the new lookup. Extra fields that the new record lacks are removed from the book, so it shows only what Open Library currently has.
- **No lookup made**: editing a book without a lookup keeps its stored cover and extra details unchanged, as in feature 004.
- **Failed lookup after an earlier successful one**: if a later lookup in the same edit fails or finds nothing, the form keeps the values from the earlier lookup and **Save** keeps that earlier lookup's extra details.
- **ISBN changed after a lookup**: if the staff member changes the ISBN in the edit form after a successful lookup and before **Save**, the extra details from that lookup are not saved; the book keeps the extra details it had before the edit.
- **Form closed or ISBN changed during a lookup**: the answer is ignored and no field is changed, as on the add form.
- **Repeated presses**: while a lookup is in progress, choosing the button again does not start a second lookup.
- **Form rules after a lookup**: every existing edit-form rule (required title and author, year rule, copies rule, valid and unique ISBN) still applies on **Save**; for example, a looked-up record with no authors leaves Author empty and the save is blocked with the usual message until an author is entered.
- **Long values**: long titles, subtitles or subject lists wrap with no horizontal scrolling at 320 px wide.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The edit-book form MUST show a **Look up on Open Library** button next to the ISBN field, behaving as the add-form button does and using the ISBN currently in the field.
- **FR-002**: The ISBN validity check, the request, the "Looking up…" status, the announcements, the ~10-second time limit, **Try again**, and the protection against stale or repeated lookups MUST behave exactly as on the add form (feature 003).
- **FR-003**: A successful lookup MUST fill in Title, Author and Publication year exactly as on the add form, replacing their current values; a field the record lacks MUST be left empty.
- **FR-004**: A successful lookup MUST also gather the extra details defined in feature 004 (cover reference, subtitle, publisher, publish date, pages, up to 5 subjects, Open Library link) for saving with the book.
- **FR-005**: A lookup MUST NOT change the ISBN field (it keeps exactly what was typed) and MUST NOT change the number of copies.
- **FR-006**: A lookup MUST NOT save anything. On **Save**, every existing edit-form rule MUST apply, including the duplicate-ISBN rule that ignores the book's own ISBN; when the save succeeds, the book's title, author, year, cover and extra details MUST be replaced by the looked-up values and stored so they remain after a reload.
- **FR-007**: Choosing **Cancel** MUST leave the stored book exactly as it was before the edit form was opened, regardless of any lookups made.
- **FR-008**: When the lookup finds nothing, fails, or times out, the app MUST show the same messages as on the add form, MUST keep every field as it was, and MUST leave the stored book unchanged.
- **FR-009**: Extra details from a lookup MUST be saved only for the ISBN they were looked up for; if the ISBN is changed after the lookup, the book MUST keep the extra details it had before the edit.
- **FR-010**: Editing a book without a successful lookup MUST keep its stored cover and extra details unchanged.
- **FR-011**: After a successful save, the list and the details view MUST show the new cover and extra details (with the "Data from Open Library" credit) as defined in feature 004.
- **FR-012**: The lookup in the edit form MUST be fully usable with the keyboard alone, with a visible focus indicator, and the edit form MUST meet WCAG 2.1 AA and the 320 px-wide layout rule while a lookup result or error is showing.
- **FR-013**: Each acceptance scenario MUST be covered by at least one automated test. Automated tests MUST NOT contact the real Open Library service or load real cover images; they MUST use recorded or simulated answers. The edit form MUST pass an automated accessibility scan while a lookup result is showing, and all five quality-gate scripts MUST pass.

### Key Entities

- **Book** (existing, from features 002–004): title, author, ISBN, publication year (optional), number of copies, and optional extra details (subtitle, publisher, publish date, pages, subjects, cover reference, Open Library link). This story lets an existing book gain or refresh its extra details through the edit form.
- **Book lookup result** (existing, from features 003–004): the details Open Library holds for one ISBN; used here to prefill the edit form and supply the extra details.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A staff member can give an existing book (including any sample book) its cover and full details with three actions: open its edit form, look it up, and save.
- **SC-002**: After refreshing "Clean Code" and saving, 100% of the extra details in its Open Library record (within feature 004's limits) are shown in its details view, and all are still shown after a reload.
- **SC-003**: In 100% of lookups in the edit form, the ISBN and the number of copies are unchanged.
- **SC-004**: In 100% of cases where the staff member chooses **Cancel**, or the lookup fails or finds nothing, the stored book is identical to what it was before the edit.
- **SC-005**: The full edit-form lookup flow can be completed with the keyboard alone, and the accessibility scan reports zero violations with a lookup result showing.
- **SC-006**: All existing catalog behaviour (list, search, add, add-form lookup, details view, edit, remove, validation) keeps working unchanged, and all five quality-gate checks pass.

## Assumptions

- The edit form reuses the add form's lookup behaviour and messages from feature 003 unchanged; only the starting values (an existing book) and the save target (updating that book) differ.
- A refresh replaces the book's extra details as a whole with the latest lookup; it does not merge old and new extra details field by field.
- The sample books are ordinary catalog books with no cover or extra details until refreshed; no automatic or bulk refresh of the catalog is part of this story.
- Changes to the extra details made by a refresh are stored in the existing version 2 catalog format from feature 004; no new storage format is needed.
- The extra details remain read-only in the edit form (they are not shown as editable fields); they change only through a lookup.
- No new runtime library is added for this feature.
- This story depends on issue #16 (feature 003, the lookup) and issue #17 (feature 004, storing and showing the extra details), and on the edit form and duplicate-ISBN rule from feature 002 (issue #12, US4).
