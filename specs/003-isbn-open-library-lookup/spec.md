# Feature Specification: Look Up a Book by ISBN on Open Library

**Feature Branch**: `main` (no feature branch created; spec directory `specs/003-isbn-open-library-lookup`)

**Created**: 2026-12-01

**Status**: Draft

**Input**: GitHub story issue #16 (part of epic #15): "User Story 1 - Look up a book by ISBN on Open Library (Priority: P1)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Look up a book by ISBN on Open Library (Priority: P1) 🎯 MVP

A library staff member adding a book types its ISBN into the add form and chooses **Look up on Open Library**, a button placed next to the ISBN field. If the ISBN is not valid, no lookup is made and the existing "ISBN is not valid" message is shown. Otherwise the app asks Open Library for that book, and the title, author(s) and publication year are filled into the form. Screen-reader users hear "Looking up…" and then "Details filled in from Open Library" (or the error). Focus stays in the form. The ISBN stays exactly as typed and the number of copies is never changed. Any value the staff member had already typed in title, author or year is replaced by the looked-up value. Nothing is saved automatically: the staff member reviews the form and chooses **Save**, and all of the existing form rules still apply, including the duplicate-ISBN rule. If Open Library does not know the ISBN, cannot be reached, or does not answer in time, the staff member sees a clear message, keeps everything already typed, and can finish the form by hand.

**Why this priority**: This is the only story in this specification and the first story of the epic. Typing title, author and year by hand is slow and causes typos. Filling them in from the ISBN saves time and reduces errors when adding a book.

**Independent Test**: Open the add form, type `9780132350884`, and choose **Look up on Open Library** (with Open Library replaced by a recorded response). Confirm that Title "Clean Code", Author "Robert C. Martin" and Year 2008 are filled in, that the ISBN and copies are unchanged, that the catalog is unchanged until **Save** is chosen, and that the status is announced. Repeat with an invalid ISBN, a not-found response, a network failure and a slow response, and confirm each shows its own message while the form can still be completed by hand.

**Acceptance Scenarios**:

1. **Given** the add form with ISBN `9780132350884`, **When** the staff member chooses **Look up on Open Library**, **Then** Title shows "Clean Code", Author shows "Robert C. Martin", Year shows 2008, the ISBN and copies are unchanged, "Details filled in from Open Library" is announced, and the catalog is unchanged.
2. **Given** the form filled in by a successful lookup, **When** the staff member enters a valid number of copies and chooses **Save**, **Then** the book is added to the catalog exactly as it would be if the details had been typed by hand.
3. **Given** the add form where the staff member has already typed a title, author and year, **When** a lookup succeeds, **Then** those three fields are replaced by the values from Open Library, and the ISBN and copies keep what the staff member typed.
4. **Given** the add form with an ISBN that is empty or not a valid ISBN-10 or ISBN-13, **When** the staff member chooses **Look up on Open Library**, **Then** no request is sent to Open Library and the ISBN field shows the existing "ISBN is not valid" message.
5. **Given** a valid ISBN that Open Library does not know, **When** the staff member looks it up, **Then** the message "No book found for this ISBN on Open Library. You can enter the details yourself." is shown and announced, every field keeps what was typed, and the form can be completed and saved by hand.
6. **Given** Open Library cannot be reached (network error), **When** the staff member looks up a valid ISBN, **Then** the message "Couldn't reach Open Library." is shown and announced with a **Try again** button, every field keeps what was typed, and the form can be completed and saved by hand.
7. **Given** Open Library does not answer within about 10 seconds, **When** the staff member looks up a valid ISBN, **Then** the lookup stops and the same "Couldn't reach Open Library." message with a **Try again** button is shown, every field keeps what was typed, and the form can be completed and saved by hand.
8. **Given** the "Couldn't reach Open Library." message, **When** the staff member chooses **Try again** and Open Library now answers, **Then** the details are filled in and the error message is gone.
9. **Given** an Open Library record with several authors, **When** the staff member looks it up, **Then** Author shows all of their names in the order given, separated by ", ".
10. **Given** an Open Library record with no authors, no publication date, or a publication date without a 4-digit year, **When** the staff member looks it up, **Then** the missing fields are left empty, the other fields are filled in, and the app does not fail.
11. **Given** an Open Library record whose publication date is written as text (for example "July 2008"), **When** the staff member looks it up, **Then** Year shows the first 4-digit year in that text (2008).
12. **Given** a looked-up ISBN that already belongs to a book in the catalog, **When** the staff member chooses **Save**, **Then** nothing is saved and the ISBN field shows the existing duplicate-ISBN message.
13. **Given** the add form, **When** the staff member uses only the keyboard to reach the lookup button, start a lookup, read the result and continue filling in the form, **Then** every step works without a mouse, focus stays in the form throughout, and "Looking up…" followed by the result or error is announced to screen-reader users.
14. **Given** the add form while a lookup result or an error message is showing, **When** an automated accessibility scan runs, **Then** it reports no violations.

### Edge Cases

- **ISBN formatting**: an ISBN typed with hyphens or spaces (for example "978-0-13-235088-4") is valid under the existing rules and can be looked up. Hyphens and spaces are left out of the request, and the ISBN field keeps what was typed.
- **ISBN-10**: a valid ISBN-10 (including one ending in "X") can be looked up as well as an ISBN-13.
- **Repeated presses**: while a lookup is in progress, choosing the lookup button again does not start a second lookup.
- **Form closed or ISBN changed during a lookup**: if the staff member cancels the form, or changes the ISBN, before the answer arrives, the answer is ignored and no field is changed.
- **Unexpected answer**: an answer from Open Library that is not a usable book record (for example an error status or content that cannot be read) is treated like a failure to reach Open Library: "Couldn't reach Open Library." with **Try again**.
- **Year that breaks a form rule**: if the looked-up year is later than the current year, it is still filled in, and the existing year rule blocks the save with its usual message.
- **Very long title or many authors**: long values fill in and wrap within the form as existing long text does, with no horizontal scrolling at 320 px wide.
- **Previous message**: starting a new lookup clears any earlier lookup result or error message.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The add-book form MUST show a **Look up on Open Library** button next to the ISBN field.
- **FR-002**: When the lookup is requested, the app MUST first check the ISBN with the existing ISBN validity rule (ISBN-10 or ISBN-13 with a correct check digit, ignoring hyphens and spaces). If it is not valid, the app MUST NOT contact Open Library and MUST show the existing "ISBN is not valid" message on the ISBN field.
- **FR-003**: For a valid ISBN, the app MUST ask Open Library for the book record with that ISBN, with hyphens and spaces removed.
- **FR-004**: On a successful lookup, the app MUST fill in:
  - Title with the record's title.
  - Author with the names of all of the record's authors, in the order given, separated by ", ".
  - Publication year with the first 4-digit year found in the record's publication date. If there is none, Year MUST be left empty.
- **FR-005**: A successful lookup MUST replace any value already typed in Title, Author and Publication year. A field for which the record has no value MUST be left empty.
- **FR-006**: A lookup MUST NOT change the ISBN field (it keeps exactly what was typed) and MUST NOT change the number of copies.
- **FR-007**: A lookup MUST NOT save anything. The book is added only when the staff member chooses **Save**, and every existing form rule (required title and author, valid and unique ISBN, year rule, copies rule) MUST still apply on save.
- **FR-008**: When Open Library reports that it has no record for the ISBN, the app MUST show "No book found for this ISBN on Open Library. You can enter the details yourself."
- **FR-009**: When Open Library cannot be reached, gives an unusable answer, or does not answer within about 10 seconds, the app MUST stop waiting and show "Couldn't reach Open Library." together with a **Try again** button that repeats the lookup for the current ISBN.
- **FR-010**: In every error case, all fields MUST keep what the staff member had typed, and the form MUST remain fully usable to complete and save by hand.
- **FR-011**: While a lookup is in progress, the app MUST show and announce "Looking up…" and MUST NOT start a second lookup.
- **FR-012**: When the lookup ends, the app MUST announce "Details filled in from Open Library" or the error message to screen-reader users, without moving focus out of the form.
- **FR-013**: If the form is closed or the ISBN is changed before a lookup answer arrives, the app MUST ignore that answer and change no field.
- **FR-014**: The lookup button, the **Try again** button and the messages MUST be usable with the keyboard alone, with a visible focus indicator, and the form MUST keep meeting WCAG 2.1 AA and the 320 px-wide layout rule while a lookup result or error is showing.
- **FR-015**: Each acceptance scenario MUST be covered by at least one automated test. Automated tests MUST NOT contact the real Open Library service; they MUST use recorded or simulated answers. The page MUST pass an automated accessibility scan while a lookup result and while an error message is showing.

### Key Entities

- **Book lookup result**: the book details Open Library holds for one ISBN. Of these, only the title, the list of author names and the publication date (free text, such as "July 2008") are used. Any of them may be missing.
- **Book** (existing, from the library book catalog feature): title, author, ISBN, publication year (optional) and number of copies. A lookup only prefills title, author and year in the add form. It never creates or changes a stored book.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For an ISBN that Open Library knows, a staff member can fill in title, author and year with one action (entering the ISBN and choosing the lookup), and a responding lookup finishes within a few seconds.
- **SC-002**: Looking up `9780132350884` produces exactly Title "Clean Code", Author "Robert C. Martin" and Year 2008, with ISBN and copies unchanged and the catalog unchanged until **Save** is chosen.
- **SC-003**: 100% of lookups with an invalid ISBN send no request to Open Library and show the ISBN message.
- **SC-004**: Each of the three failure cases (not found, network error, no answer within about 10 seconds) shows its own message, and in each the staff member can still complete and save the book by hand without reloading the page.
- **SC-005**: The full lookup flow can be completed with the keyboard alone, its status is announced to screen-reader users, and the accessibility scan reports zero violations while a result or an error is showing.
- **SC-006**: All existing catalog behaviour (list, search, add, edit, remove, validation) keeps working unchanged, and all of the project's quality-gate checks pass.

## Assumptions

- The lookup button is offered on the add-book form only. Looking up details while editing an existing book is out of scope for this story.
- Open Library's public books data service, queried by ISBN, is the only source. No API key or sign-in is needed, and a response with no record for the ISBN means "not found".
- A record's "title" is used as the title as given (any subtitle is not added). Author names are taken in the order Open Library lists them.
- The "about 10 seconds" limit is a single fixed wait of 10 seconds per lookup attempt; there is no automatic retry, only the **Try again** button.
- Looked-up values are not cached; each lookup asks Open Library again.
- The staff member's browser can reach Open Library directly; no server of our own is placed between them.
- No new runtime library is added for this feature, and all five quality-gate scripts defined by the project constitution must pass.
- This story has no dependency on other stories in epic #15. It builds on the existing book catalog and its add form and validation rules (spec 002, issue #12).
