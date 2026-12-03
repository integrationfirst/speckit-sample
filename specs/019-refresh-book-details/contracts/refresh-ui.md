# UI Contract: Look up on Open Library in the edit form

**Feature**: `specs/019-refresh-book-details` | Reuses the add-form contract of
`specs/003-isbn-open-library-lookup/contracts/` and the details/cover contract of
`specs/004-book-cover-details/contracts/details-ui.md`.

## Edit dialog structure (changed)

`role="dialog"` named "Edit {original title}" (the heading keeps the stored title during a lookup).

| Order | Element | Change |
|-------|---------|--------|
| 1 | Title input (initial focus) | — |
| 2 | Author input | — |
| 3 | ISBN input + **Look up on Open Library** button (`type="button"`) | NEW in edit mode |
| 4 | ISBN status line `role="status"` (always mounted, empty when idle) + **Try again** when unreachable | NEW in edit mode |
| 5 | Publication year (optional) | — |
| 6 | Copies | — |
| 7 | Cancel, Save | — |

**Search Open Library** (feature 005) is NOT shown in edit mode.

## Behaviour (identical to the add form unless noted)

| Trigger | Result |
|---------|--------|
| Look up with an empty or invalid ISBN | No request; ISBN error "ISBN is not valid" (existing `MESSAGES.isbnInvalid`); focus to ISBN. |
| Look up with a valid ISBN | Status "Looking up…"; button `aria-disabled="true"` (keeps focus); repeat presses ignored. |
| Answer `found` | Title, Author, Year replaced (missing → empty); ISBN and Copies untouched; status "Details filled in from Open Library". Nothing stored. |
| Answer `not-found` | Status "No book found for this ISBN on Open Library. You can enter the details yourself."; no field changes. |
| No answer / network error / ≥ 10 s | Status "Couldn't reach Open Library." + **Try again**; no field changes. Try again moves focus to the lookup button before retrying. |
| ISBN edited while loading or after a result | Request aborted, status cleared, earlier lookup extras dropped (fields already filled stay). |
| Save (valid) | Dialog closes; book updated per data-model.md "Extras update"; focus returns to the book's **Edit** button; list shows the small cover, Details shows cover, subtitle, publisher, publish date, pages, subjects, "View on Open Library" and the "Data from Open Library" credit. |
| Save (invalid, e.g. empty Author or another book's ISBN) | Existing error messages; nothing stored. |
| Cancel / Escape (any time) | Dialog closes; stored book unchanged; late answers ignored. |

## Accessibility states scanned by axe (Playwright)

1. Edit form of "Clean Code" after a successful lookup ("Details filled in from Open Library" showing).
2. Edit form after an unreachable answer (message + **Try again** showing).

Both: zero violations; no horizontal scroll at 320 px wide.
