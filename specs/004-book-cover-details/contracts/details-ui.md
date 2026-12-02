# UI Contract: Covers, Details View and Open Library Credit

**Feature**: `004-book-cover-details` | **Plan**: [../plan.md](../plan.md)

Tests query by role, accessible name and text (Principle II). Copy below is exact.

## Catalog list item (`BookListItem`, changed)

| Element | Role / markup | Accessible name / text | Notes |
|---------|---------------|------------------------|-------|
| Small cover | `img` | `Cover of {title}` | Only when `openLibrary.coverId` is set and the image has not failed. `src` = `coverUrl(id, "S")`, `width=48 height=72`, `loading="lazy"` |
| Placeholder | `div[aria-hidden="true"]` | — (not in the accessibility tree) | Same 48 × 72 box; shown when no cover or the image fired `error`. No `<img>` rendered |
| Details button | `button` | `Details for {title}` (visible text `Details`) | First of the three buttons; then `Edit {title}`, `Remove {title}` (unchanged) |

The existing title heading and Author/ISBN/Year/Copies list are unchanged. The new details are
**not** shown in the list item.

## List credit (`BookList`, changed)

| Condition | Element |
|-----------|---------|
| At least one **shown** book has `openLibrary.coverId` | One `<p>` after the `<ul>` containing `link` "Data from Open Library" → `https://openlibrary.org/` |
| Otherwise | Not rendered |

## Details view (`BookDetailsDialog`, new)

Native modal `<dialog>` via `Modal`: `role="dialog"`, accessible name = book title (`aria-labelledby`
→ the `h2`).

Order of content:

1. `h2` title (from `Modal`); subtitle as a `<p>` directly under it when present.
2. Medium cover: `img` "Cover of {title}", `src` = `coverUrl(id, "M")`, `width=128 height=192`; or
   the same-size decorative placeholder (no cover / image `error`). Independent of the list cover.
3. `<dl>` with these rows, in this order, each **only when the book has the value** (no empty
   labels):

   | Term (`dt`) | Value (`dd`) |
   |-------------|--------------|
   | Subtitle | — (shown under the title, not in the list) |
   | Author | `book.author` (all authors, as stored) |
   | Publisher | `openLibrary.publisher` |
   | Publish date | `openLibrary.publishDate` |
   | Year | `book.year` (omitted when `null`) |
   | Pages | `openLibrary.pages` |
   | Subjects | `<ul>` of `openLibrary.subjects`, one `<li>` each |
   | ISBN | `book.isbn` |
   | Copies | `book.copies` |

4. `link` "View on Open Library" → `openLibrary.url` (only when `url` present).
5. `link` "Data from Open Library" → `https://openlibrary.org/` (only when `openLibrary` present).
6. `button` "Close" (`type="button"`), receives focus when the dialog opens.

A book entered by hand therefore shows: title, placeholder, Author, Year (if known), ISBN, Copies,
Close — and no Open Library link or credit (AS7).

### Behaviour

| Action | Result |
|--------|--------|
| Activate **Details for {title}** (click, Enter or Space) | Dialog opens; focus on **Close** |
| Activate **Close** | Dialog closes; focus returns to that book's **Details for {title}** button |
| Press Escape | Same as Close |
| Tab / Shift+Tab inside | Focus stays inside the dialog (native modal) |

The catalog is never changed by the details view.

## Layout (Principle IV, FR-012)

- No horizontal scroll at 320 px with covers in the list or with the details view open.
- List item: `flex gap-3`; cover `shrink-0`; text column `min-w-0 flex-1`; long values `break-words`.
- Details: cover above the `<dl>` below `sm`; side by side from `sm`. Subjects, publishers and
  subtitle wrap.
- Links and buttons have the existing visible focus style (`focus-visible:outline-blue-700`); link
  colour meets AA contrast (e.g. `text-blue-700 underline`).

## Accessibility scan states (axe, WCAG 2.1 A/AA tags)

1. List with at least one loaded cover, one placeholder and the credit.
2. Details view open for a looked-up book with every field.
