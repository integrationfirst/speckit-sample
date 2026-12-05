# Data Model: Filter the Catalog by Subject

**Feature**: `specs/036-catalog-subject-filter` | No stored data changes.

## Book (existing, unchanged)

Defined in `src/catalog/types.ts`. The only field this feature reads beyond title/author is
`book.openLibrary?.subjects?: string[]` (1–5 non-blank strings when present, validated on load by
`storage.ts`; absent on sample and hand-entered books). The storage envelope (version 2) is
untouched (FR-009).

## SubjectKey (derived)

`string` = `subject.trim().toLocaleLowerCase("en")` (research R-03).

| Rule | Source |
|------|--------|
| `""` (blank or whitespace-only subject) is never a key; such subjects are ignored | FR-004 |
| Two subjects are equivalent iff their keys are equal | FR-003, FR-005 |

## SubjectOption (derived, never stored)

```ts
interface SubjectOption {
  key: string;   // SubjectKey, unique within the option list
  label: string; // display spelling (trimmed)
  count: number; // books having ≥ 1 subject with this key; ≥ 1
}
```

| Field | Rule |
|-------|------|
| `key` | One option per distinct non-blank key across all books |
| `count` | A book counts at most once per key even if it lists several spellings (FR-003) |
| `label` | Most-voted trimmed spelling, one vote per book per distinct spelling; tie → collator order, then code-unit order (R-04) |
| ordering | By `label` with `Intl.Collator("en", { sensitivity: "base" })`, then by `key` (FR-002) |

Accessible/visible text of an option: `` `${label} (${count})` `` e.g. "Software engineering (3)".

## SubjectSelection (view state, never stored)

`readonly string[]` of `SubjectKey`s held in `CatalogPage` local state; initially `[]`; resets on
reload.

| Event | Transition |
|-------|-----------|
| Check option `k` | `selection ∪ {k}` (keeps option order for stability) |
| Uncheck option `k` | `selection \ {k}` |
| Clear subjects | `[]` |
| Catalog changes (add / edit / refresh / delete) | `keepAvailable(selection, subjectOptions(books))` — keys without an option are dropped (FR-007) |
| Last subject-bearing book removed | options become `[]` → selection `[]`, filter hidden, hint shown |

## Visible list (derived)

```text
visible = filterBySubjects(filterBooks(sortBooks(books), query), selection)
```

| Condition | Result |
|-----------|--------|
| `selection` empty | No subject restriction (books without subjects included) |
| `selection` non-empty | Books with ≥ 1 subject whose key ∈ selection (any-of); books without subjects excluded |
| Combined with `query` | Must match both (FR-006); order unchanged (FR-009) |
