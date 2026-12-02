# Feature Specification: Find a Book on Open Library by Title or Author

**Feature Branch**: `main` (no feature branch created; spec directory `specs/005-open-library-title-search`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: GitHub story issue #18 (part of epic #15): "User Story 3 - Find a book on Open Library by title or author", read from `.specify/issue-flow/18/issue.md`. The issue labels the story P3 within the epic; this specification holds that single story as its P1.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a book on Open Library by title or author (Priority: P1) 🎯 MVP

A library staff member is adding a book but does not have its ISBN to hand. In the add form they choose **Search Open Library**, which shows a search field for a title or author. As they type, the app waits until they pause (about 400 ms) and, once there are at least 3 characters, asks Open Library for matching books. Up to 10 results are listed, each with a small cover (or the neutral placeholder from feature 004), the title, the author(s) and the first published year, and the number of results is announced (for example "10 results"). The staff member picks the right book. Its Title and Author are filled in, and its ISBN is filled in too (the first ISBN-13, or the first ISBN-10 if there is none). The app then runs the existing ISBN lookup from feature 003, so the year and the extra details come from that edition. Nothing is saved automatically: the staff member reviews the form and chooses **Save**. If the chosen book has no ISBN at all, only Title and Author are filled in and the staff member is told to enter the ISBN by hand. If nothing matches, Open Library cannot be reached, or it does not answer in time, a clear message is shown and announced, and the form can still be completed by hand.

**Why this priority**: This is the only story in this specification. Without it, a staff member who lacks the ISBN must type every detail by hand. Searching by title or author lets them reuse the lookup from issue #16 and the covers from issue #17 for any book Open Library knows.

**Independent Test**: With Open Library replaced by recorded answers, open the add form, choose **Search Open Library** and type "refactoring fowler". Confirm one search is sent after the pause, the results show title, author, year and a cover or placeholder, and "N results" is announced. Choose a result with the keyboard and confirm Title, Author and ISBN are filled in, the ISBN lookup fills in the year, and nothing is saved until **Save** is chosen. Repeat with a result that has no ISBN, a search with no results, a network failure and a slow answer, and confirm each behaves as described below.

**Acceptance Scenarios**:

1. **Given** the add form, **When** the staff member chooses **Search Open Library**, **Then** a labelled search field for title or author is shown and receives focus.
2. **Given** the search field, **When** the staff member types "refactoring fowler" and pauses, **Then** exactly one search is sent to Open Library for that text, and up to 10 results are listed, each showing its small cover (or the placeholder when it has none), title, author(s) and first published year.
3. **Given** the search field, **When** the staff member types fewer than 3 characters (ignoring leading and trailing spaces), **Then** no search is sent and no results are shown.
4. **Given** the search field, **When** the staff member types several characters quickly with no pause of about 400 ms between them, **Then** only one search is sent, for the full text, after they stop typing, not one per keystroke.
5. **Given** search results are showing, **When** they appear, **Then** the number of results is announced to screen-reader users (for example "10 results").
6. **Given** a result that has ISBN-13 and ISBN-10 numbers, **When** the staff member chooses it, **Then** Title and Author are filled in from the result, the ISBN field gets the result's first ISBN-13, and the existing ISBN lookup runs for that ISBN so the year (and the extra details from feature 004) come from that edition.
7. **Given** a result that has only ISBN-10 numbers, **When** the staff member chooses it, **Then** the ISBN field gets the result's first ISBN-10 and the ISBN lookup runs for it.
8. **Given** a result has been chosen and the form filled in, **When** the staff member has not yet chosen **Save**, **Then** the catalog is unchanged; **When** they choose **Save**, **Then** the book is added following all existing form rules (including the duplicate-ISBN rule).
9. **Given** a result that has no ISBN, **When** the staff member chooses it, **Then** only Title and Author are filled in, no ISBN lookup is run, and the message "This book has no ISBN on Open Library. Enter the ISBN by hand." is shown and announced next to the ISBN field.
10. **Given** a search that Open Library answers with no matches, **When** the answer arrives, **Then** the message "No books found on Open Library" is shown and announced, and the form stays usable by hand.
11. **Given** Open Library cannot be reached (network error), **When** a search is sent, **Then** the message "Couldn't reach Open Library." is shown and announced, everything already typed is kept, and the form stays usable by hand.
12. **Given** Open Library does not answer within about 10 seconds, **When** a search is sent, **Then** the search stops and the message "Open Library is taking too long to answer." is shown and announced, everything already typed is kept, and the form stays usable by hand.
13. **Given** the add form, **When** the staff member uses only the keyboard to open the search, type a query, move through the results (each a button) and choose one, **Then** every step works without a mouse, with a visible focus indicator.
14. **Given** a screen 320 px wide with search results showing, **When** the page is viewed, **Then** there is no horizontal scrolling.
15. **Given** the add form with search results showing, **When** an automated accessibility scan runs, **Then** it reports no violations.

### Edge Cases

- **Text shortened below 3 characters**: if the staff member deletes text until fewer than 3 characters remain, any pending search is cancelled, no new search is sent, and earlier results and messages are cleared.
- **Out-of-order answers**: if an earlier search answers after a later one, only the answer for the latest text is shown.
- **New search clears old state**: starting a new search clears any earlier results or search message.
- **More than 10 matches**: at most 10 results are shown; there is no paging.
- **Missing result fields**: a result without an author, a first published year or a cover still appears; the missing author or year is left out and the placeholder replaces the cover.
- **Several authors**: all author names are shown in the result, joined by ", ", and the same text fills the Author field.
- **Cover fails to load**: the placeholder replaces the small cover in the result and no broken image is shown.
- **Chosen ISBN unknown to the ISBN lookup, or lookup fails**: the Title, Author and ISBN from the chosen result stay filled in, and the existing ISBN-lookup messages from feature 003 are shown; the form can still be completed by hand.
- **Fields already typed**: choosing a result replaces whatever was in Title, Author and ISBN; the number of copies is never changed.
- **Chosen ISBN already in the catalog**: the form is filled in as usual and the existing duplicate-ISBN rule blocks the save with its usual message.
- **Long titles or author lists**: they wrap within the results list, with no horizontal scrolling at 320 px.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The add form MUST offer a **Search Open Library** option that shows a labelled search field for a title or author.
- **FR-002**: The app MUST send a search only after the staff member has stopped typing for about 400 ms, and only when the text (ignoring leading and trailing spaces) has at least 3 characters; typing in quick succession MUST result in a single search for the final text.
- **FR-003**: Each search MUST ask Open Library's public book search for books matching the typed text, requesting at most 10 results with their title, author(s), first published year, ISBNs and cover reference.
- **FR-004**: The app MUST list up to 10 results, each showing a small cover (or the neutral placeholder from feature 004 when there is no cover or it fails to load), the title, the author(s) and the first published year when known.
- **FR-005**: Each result MUST be a button that can be reached and chosen with the keyboard, and the number of results MUST be announced to screen-reader users (for example "10 results").
- **FR-006**: Choosing a result MUST fill in Title and Author from the result and MUST fill in the ISBN with the result's first ISBN-13, or its first ISBN-10 if it has no ISBN-13.
- **FR-007**: After filling in an ISBN from a result, the app MUST run the existing ISBN lookup (feature 003) for that ISBN, so the year and extra details come from that edition, with all of that lookup's existing behaviour and messages.
- **FR-008**: Choosing a result that has no ISBN MUST fill in Title and Author only, MUST NOT run the ISBN lookup, and MUST show and announce that the ISBN must be entered by hand.
- **FR-009**: Choosing a result MUST NOT save the book; the staff member saves it with **Save**, and all existing form rules (including the duplicate-ISBN rule) MUST still apply.
- **FR-010**: The app MUST show and announce a distinct message for each search failure: "No books found on Open Library" when there are no matches, "Couldn't reach Open Library." when Open Library cannot be reached or gives an unusable answer, and "Open Library is taking too long to answer." when it does not answer within about 10 seconds. In every case everything already typed MUST be kept and the form MUST remain usable by hand.
- **FR-011**: Only the answer to the most recent search MUST be shown; a new search, or shortening the text below 3 characters, MUST clear earlier results and search messages.
- **FR-012**: The search option, search field and results MUST meet WCAG 2.1 AA, be fully usable with the keyboard alone with a visible focus indicator, and MUST NOT scroll horizontally at 320 px wide.
- **FR-013**: Each acceptance scenario MUST be covered by at least one automated test. Automated tests MUST NOT contact the real Open Library or load real cover images; those requests MUST be mocked or intercepted. The add form MUST pass an automated accessibility scan while search results are showing.
- **FR-014**: All five quality-gate checks (type check, lint, unit tests, end-to-end tests and build) MUST pass.

### Key Entities

- **Search query**: the title or author text the staff member types; it is searched only when it has at least 3 characters and typing has paused.
- **Search result**: one book returned by Open Library's search, with its title, author name(s), first published year, a list of ISBNs (ISBN-13 and/or ISBN-10, possibly none) and an optional cover reference. Results are shown only; they are never stored.
- **Book** (from features 002–004): unchanged. A chosen result only pre-fills the add form; the saved book is formed exactly as for a manual or ISBN-looked-up entry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A staff member without the ISBN can fill in a known book's title, author, ISBN and year by typing a title or author and choosing one result, without typing any of those fields by hand.
- **SC-002**: Typing any text in quick succession sends exactly one search per pause, and 100% of texts shorter than 3 characters send no search.
- **SC-003**: Results appear within a few seconds of the staff member pausing when Open Library is responding normally.
- **SC-004**: Each of the three failure cases (no results, network error, no answer within about 10 seconds) shows its own message, and in each the staff member can still complete and save the book by hand without reloading the page.
- **SC-005**: The whole search-and-choose flow can be completed with the keyboard alone, the result count is announced, there is no horizontal scrolling at 320 px, and the accessibility scan reports zero violations with results showing.
- **SC-006**: All existing catalog behaviour (list, search of the catalog, add, edit, remove, validation, ISBN lookup, covers and details) keeps working unchanged, and all five quality-gate checks pass.

## Assumptions

- Open Library's public search service is used without an API key or sign-in, and the browser calls it directly, as for the ISBN lookup and covers.
- "About 10 seconds" is the same single fixed wait used by the ISBN lookup (feature 003); there is no automatic retry.
- The issue asks that the no-results, network-error and timeout cases each show their own message, so the timeout gets its own wording here, unlike the ISBN lookup, where the network error and timeout share one message. The exact wording of the network, timeout and missing-ISBN messages is a reasonable default and may be adjusted in review.
- The search option sits inside the add form and does not replace the ISBN lookup; the edit form does not get it.
- Choosing a result hides the results list; the search field keeps its text so the staff member can choose again.
- The first ISBN-13 or ISBN-10 is taken in the order Open Library lists them; the app does not try to pick the "best" edition.
- No new runtime library is added for this feature.
- This story depends on issue #16 (feature 003) for the ISBN lookup and filling in the form, and on issue #17 (feature 004) for the cover placeholder.
