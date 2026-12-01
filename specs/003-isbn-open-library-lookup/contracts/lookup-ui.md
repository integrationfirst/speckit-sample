# UI Contract: ISBN lookup in the Add book dialog

**Feature**: `003-isbn-open-library-lookup` | Extends [002 catalog-page-ui](../../002-library-book-catalog/contracts/catalog-page-ui.md)

Applies to the **Add book** dialog only. The **Edit** dialog is unchanged (spec assumption).

## Elements (in DOM order, inside the dialog's `<form>`)

| Element | Role / accessible name | Notes |
|---------|------------------------|-------|
| ISBN input | `textbox` "ISBN" | Unchanged; error via `aria-describedby` |
| Lookup button | `button` "Look up on Open Library" | `type="button"`, beside the ISBN input (wraps below at narrow widths); `aria-disabled="true"` while loading, never `disabled` |
| Lookup status | `status` (polite live region) | Always mounted; text per [data-model › LookupStatus](../data-model.md#lookupstatus-ui-state-owned-by-useisbnlookup); visible text, `text-sm break-words` |
| Try again | `button` "Try again" | Only in `unreachable` state; `type="button"`; repeats lookup for the **current** ISBN value |

The lookup button and Try again use `buttonStyles.secondary` (visible focus outline, AA contrast).

## Behaviour

| Trigger | Result |
|---------|--------|
| Lookup with empty/invalid ISBN | No request. ISBN field shows "Enter a valid ISBN-10 or ISBN-13."; focus → ISBN input; status cleared |
| Lookup with valid ISBN | Status "Looking up…"; one request; focus stays on button |
| Lookup pressed again while loading | Ignored |
| Found | Title/Author/Year replaced (empty where the record has none); ISBN and Copies untouched; status "Details filled in from Open Library"; nothing saved |
| Not found | Status "No book found for this ISBN on Open Library. You can enter the details yourself."; no field changes |
| Network error, non-2xx, unreadable/unusable answer, 10 s timeout | Status "Couldn't reach Open Library." + Try again; no field changes |
| Try again → found | Fields filled; error and Try again removed; focus → lookup button |
| ISBN edited while loading | Request aborted; status cleared; no field changes when the answer would have arrived |
| ISBN edited after a result | Status cleared |
| Cancel / Escape while loading | Dialog closes; request aborted; nothing applied |
| Save after lookup | Existing validation (incl. duplicate ISBN, year rule) and add flow, unchanged |

## Layout

- From 320 px: no horizontal scroll with the status or error showing and with a very long title /
  many authors filled in.
- ISBN row: `flex flex-wrap gap-2`; input grows, button keeps its size and wraps when needed.

## Accessibility scan states (axe, WCAG 2.1 A/AA tags)

1. Add dialog after a successful lookup.
2. Add dialog with "Couldn't reach Open Library." and Try again showing.
3. Add dialog with the not-found message showing.
