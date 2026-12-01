# UI Contract: Catalog Page

**Feature**: `002-library-book-catalog` | Supersedes the main-area content of
[`001` home-page-ui.md](../../001-init-react-ts-tailwind/contracts/home-page-ui.md); its landmark,
single-`h1`, 320 px and axe rules still apply.

This contract is what tests query. Tests use roles, accessible names and visible text only
(Principle II). Exact copy is listed so tests and implementation agree.

## Page shell

| Element | Contract |
|---------|----------|
| Document title | `Library Catalog` |
| `banner` | Contains the text `Library Catalog` (not a heading). |
| `main` | Contains exactly one `h1`: `Book catalog`. |
| `contentinfo` | Contains `© Library Catalog`. |

## Main area (in order)

1. `h1` **Book catalog**
2. **Search field**: `<input type="search">`, label `Search by title or author` (visible).
3. **Add button**: `button` named `Add book`.
4. **Catalog section**: `section` labelled by its `h2`.
   - `h2` text `Books (<n>)` where `<n>` is the total number of books in the catalog, not the
     filtered count; `tabIndex=-1` so focus can be moved to it.
   - One of (see data-model view-state table):
     - **List**: `list` (`<ul>`) of `listitem`s in display order. Each item:
       - `h3` with the book title.
       - Description list (`<dl>`) with terms `Author`, `ISBN`, `Year`, `Copies`; `Year` shows
         `Not known` when the year is null.
       - `button` named `Edit <title>` and `button` named `Remove <title>` (visible text `Edit` /
         `Remove`, full name via `aria-label`).
     - **Empty catalog**: paragraph `The catalog has no books yet.`
     - **No results**: `role="status"` containing `No books match “<trimmed query>”.`
5. **Announcement region**: a visually hidden `role="status"` (`aria-live="polite"`) that receives
   `Added “<title>”.` after an add and `Removed “<title>”.` after a remove. Always rendered so the
   announcement is picked up.

## Book form dialog (add and edit)

| Aspect | Contract |
|--------|----------|
| Container | `dialog` (modal, opened with `showModal()`), accessible name from its `h2`. |
| Heading | `Add book` or `Edit <title>` (title as stored before editing). |
| Fields (in order) | Text inputs labelled `Title`, `Author`, `ISBN`, `Publication year (optional)`, `Copies`. Year and copies use `inputMode="numeric"`. Add form defaults: all empty except `Copies` = `1`. Edit form: prefilled from the book (`year` null → empty). |
| Buttons | `Save` (submit) and `Cancel` (`type="button"`). |
| On open | Focus moves to the `Title` input. |
| Validation | On `Save`, per research R-07 and data-model. Each invalid input: `aria-invalid="true"`; message element directly below it, referenced by `aria-describedby` (accessible description equals the message). Focus moves to the first invalid input. After a failed save, messages update as fields change. |
| Valid save | Dialog closes; catalog updated and stored; focus per "Focus after closing". |
| Cancel | `Cancel` button or Escape: dialog closes, nothing saved, focus to opener. |

## Remove confirmation dialog

| Aspect | Contract |
|--------|----------|
| Container | `dialog` (modal), accessible name from its `h2` `Remove book?`. |
| Body | `Remove “<title>” by <author> from the catalog?` |
| Buttons | `Remove` (destructive, red) and `Cancel`. |
| On open | Focus moves to `Cancel` (safe default for a destructive action). |
| Confirm | Book removed and stored; dialog closes; focus to the `Books (<n>)` heading; announcement `Removed “<title>”.` |
| Cancel | `Cancel` or Escape: nothing changes; focus to that book's `Remove <title>` button. |

## Focus after closing (FR-020)

| Closed by | Focus goes to |
|-----------|---------------|
| Add: Save | `Add book` button (plus announcement `Added “<title>”.`) |
| Add: Cancel / Escape | `Add book` button |
| Edit: Save | That book's `Edit <new title>` button; if the book is hidden by the active search, the `Books (<n>)` heading |
| Edit: Cancel / Escape | That book's `Edit <title>` button |
| Remove: Confirm | `Books (<n>)` heading |
| Remove: Cancel / Escape | That book's `Remove <title>` button |

## Layout and styling

- Tailwind utilities only; `src/index.css` stays the single entry file (Principle IV).
- Mobile-first single column; from `sm` the search field and `Add book` button sit on one row.
- Long titles and names wrap (`break-words`); no horizontal scrolling at 320 px with or without a
  dialog open. Dialogs are `w-full max-w-lg` with page margin, scroll internally if taller than the
  viewport, and use a dimmed `::backdrop` (`backdrop:bg-slate-900/50`).
- Every interactive element shows a visible focus ring (`focus-visible:outline-2
  focus-visible:outline-offset-2`); text and controls meet 4.5:1 (text) and 3:1 (UI) contrast.
- Error text uses `text-red-700` and is never conveyed by colour alone.

## Accessibility scans (FR-022, SC-006)

The Playwright axe scan (tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) reports zero violations
on: the catalog page with sample books; the page with the add form open; the add form showing
validation errors; the remove confirmation open; the empty catalog; the "no results" state.
