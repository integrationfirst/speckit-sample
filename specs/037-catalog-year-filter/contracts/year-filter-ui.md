# UI Contract: Year Filter

**Feature**: `specs/037-catalog-year-filter`. Describes what tests may rely on (roles, names,
behaviour). Styling is Tailwind utilities only.

## Placement

On the catalog page, directly below the row holding **Search by title or author** and **Add book**,
above the **Books (n)** section. Rendered only when at least one book has a year (FR-010).

## Structure and accessible names

```text
group "Year"                                  <fieldset><legend>Year</legend>
├── combobox "From"                           <label>From</label><select>
│   ├── option "Any"   (value "")             selected by default
│   └── option "<year>" … ascending           one per distinct year
├── combobox "To"                             same option list as From
└── checkbox "Include books with unknown year"  unchecked by default
```

Test locators: `getByRole("group", { name: "Year" })`, `getByLabel("From", { exact: true })`,
`getByLabel("To", { exact: true })`, `getByRole("checkbox", { name: "Include books with unknown year" })`.

## Behaviour

| Action | Result |
|--------|--------|
| Choose a From year | List shows books with year ≥ From (and ≤ To if set); unknown-year books hidden unless the checkbox is on |
| Choose a To year | Same, with year ≤ To |
| Choose **Any** | That end is cleared |
| From is set | To options with year < From have `disabled` |
| To is set | From options with year > To have `disabled` |
| Toggle checkbox | Unknown-year books shown/hidden while a range is set; no visible change when no range |
| Catalog changes | Options update in the same render; a selected year that vanished resets that select to **Any** (no extra message) |
| Every dated book removed or made undated | The group disappears; every remaining book shows |

The list updates on change with no submit button and no page reload. The **Books (n)** heading
keeps showing the catalog total. When search + year match nothing, the existing status
"No books match “<search>”." appears.

## Accessibility and layout

- Every control has a visible label; the legend names the group.
- Keyboard: `Tab` reaches From, To, then the checkbox in that order; arrow keys change a focused
  select and skip disabled options; `Space` toggles the checkbox.
- Focus ring on each control: `focus-visible:outline-2 focus-visible:outline-offset-2
  focus-visible:outline-blue-700` (same as `SearchField`); select/checkbox borders `slate-500` for
  ≥ 3:1 non-text contrast.
- Mobile-first: controls wrap (`flex flex-wrap gap-3`); at 320 px no horizontal scrolling.
- axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) reports 0 violations with a range set and the
  checkbox on.
