# UI Contract: Search Open Library in the Add Form

**Feature**: `005-open-library-title-search` | **Plan**: [../plan.md](../plan.md)

Tests query by these roles, names and texts (Principle II). Exact copy is part of the contract.

## Placement

Add-book dialog only, as the first item in the form, above **Title**. The edit dialog is unchanged.

## Disclosure button

| Property | Value |
|----------|-------|
| Role / name | `button` "Search Open Library" |
| `aria-expanded` | `false` closed, `true` open |
| `aria-controls` | id of the panel (present only while open) |
| Activating while closed | opens the panel and moves focus to the search input (AS1) |
| Activating while open | closes the panel; pending search cancelled; results, messages and query reset |

## Panel (while open)

```text
<section aria-label="Search Open Library" id=…>
  <label>Title or author</label> <input type="text" enterKeyHint="search" autocomplete="off">
  <p role="status">{status text}</p>                     ← always mounted while the panel is open
  <ul aria-label="Open Library results">                  ← only when status is "results"
    <li><button type="button">[cover] Title / Authors / First published YYYY</button></li> × 1–10
  </ul>
</section>
```

| Element | Contract |
|---------|----------|
| Input | role `textbox`, name "Title or author"; Enter does nothing (never submits the form); typing calls `setQuery` |
| Status line | text per data-model "Status line text"; empty while idle or searching |
| Result button | name = visible text: title, then authors (if any), then "First published {year}" (if known) |
| Result cover | `BookCover size="small" decorative`: `<img alt="">` with `-S.jpg?default=false`, or the aria-hidden placeholder; fixed 48 × 72 box |
| Choosing a result | `onPick(result)`; results list and status text are cleared; query stays in the input |

## After a pick (form)

| Case | Title / Author | ISBN | Year | Focus | ISBN status line |
|------|----------------|------|------|-------|------------------|
| Result has an ISBN | from result | chosen ISBN | from edition lookup if found | Title input | 003 lookup texts: "Looking up…" → "Details filled in from Open Library" / not-found / unreachable + Try again |
| Result has no ISBN | from result | `""` | unchanged | ISBN input | "This book has no ISBN on Open Library. Enter the ISBN by hand." |

Copies is never changed. Nothing is saved until **Save** (existing rules apply).

## Keyboard

Tab order inside the dialog: **Search Open Library** → (input → result buttons, when open) →
Title → Author → ISBN → **Look up on Open Library** → … → Cancel → Save. Every control is a native
input or button with the shared visible focus ring (`focus-visible:outline-2 … outline-blue-700`).
Escape still closes the dialog (Modal behaviour unchanged).

## Layout

From 320 px wide: result buttons `w-full`, cover box fixed, text column `min-w-0 flex-1
break-words`; long titles and author lists wrap; `document.documentElement.scrollWidth <=
clientWidth`.

## Accessibility scan states (Playwright + axe)

1. Add dialog open, search panel open, 10 results showing (covers mocked as images).
2. Add dialog open, search panel open, the "No books found on Open Library" message showing.
