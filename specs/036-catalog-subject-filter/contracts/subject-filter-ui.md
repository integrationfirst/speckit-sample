# UI Contract: Subject filter on the catalog list

**Feature**: `specs/036-catalog-subject-filter` | Extends the catalog page toolbar of features
002 (search) and 003–005 (Add book).

## Toolbar structure

| Order | Element | Notes |
|-------|---------|-------|
| 1 | Search field "Search by title or author" (`role="searchbox"`) | unchanged |
| 2a | **Subject filter** (when ≥ 1 option) | see below |
| 2b | Hint `<p>` "Subjects come from looking a book up on Open Library." (when 0 options) | plain text, `text-sm text-slate-600`, under the search field |
| 3 | **Add book** button | unchanged |

Layout: stacked below `sm`; one row from `sm` (`sm:flex-row sm:items-end`). No horizontal scroll at
320 px (FR-011).

## Subject filter

```html
<details>
  <summary>Subject<span> · 2 selected</span></summary>      <!-- count part only when ≥ 1 selected -->
  <div>                                                     <!-- panel: in flow < sm, absolute ≥ sm -->
    <fieldset>
      <legend class="sr-only">Filter by subject</legend>
      <div class="max-h-64 overflow-y-auto">
        <label><input type="checkbox"> Agile software development (1)</label>
        <label><input type="checkbox"> Software engineering (3)</label>
        …                                                   <!-- one per SubjectOption, A–Z -->
      </div>
    </fieldset>
    <button type="button">Clear subjects</button>           <!-- only when ≥ 1 selected -->
  </div>
</details>
```

| Element | Role / accessible name | Behaviour |
|---------|------------------------|-----------|
| summary | button-like disclosure, name starts "Subject" | Enter/Space opens/closes the panel; starts closed |
| checkbox | `checkbox` named "{label} ({count})" | Space toggles; checked = key in selection |
| Clear subjects | `button` "Clear subjects" | Clears the selection; focus moves to the summary |

Option labels wrap (`break-words`); the list scrolls vertically when long. All focusable elements
show the project's visible focus outline.

## Behaviour

| Trigger | Result |
|---------|--------|
| Check / uncheck a subject | List immediately shows books with any selected subject that also match the search text, title-then-author order |
| Clear subjects (or uncheck all) | Every book matching the search text is shown |
| Book added / edited / refreshed / deleted | Options and counts recompute in the same interaction; a selected option with no remaining book disappears and leaves the selection |
| Last subject-bearing book removed | Filter disappears, selection dropped, hint shown |
| Search + selection match nothing | Status line "No books match “{query}” in the selected subjects." (without subjects: unchanged "No books match “{query}”.") |
| Page reload | Selection reset; stored catalog unchanged |

## Accessibility states scanned by axe (Playwright)

1. Catalog with subject-bearing books, filter **open** with two options **checked**.
2. Sample-only catalog (filter hidden, hint shown).

Both: zero violations; no horizontal scroll at 320 px wide with the filter open.
