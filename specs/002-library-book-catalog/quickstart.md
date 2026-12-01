# Quickstart: Validate the Book Catalog

**Feature**: `002-library-book-catalog` | **Plan**: [plan.md](./plan.md)

How to prove the feature works end to end. Behaviour details live in
[contracts/catalog-page-ui.md](./contracts/catalog-page-ui.md) and
[data-model.md](./data-model.md); this guide only says what to run and what to expect.

## Prerequisites

- Node.js `>=22.12` (`nvm use` reads `.nvmrc`), npm.
- Dependencies installed: `npm ci`.
- Playwright Chromium installed once: `npx playwright install chromium`.

## V1 — Automated gate (SC-007)

```bash
npm run typecheck && npm run lint && npm run test:unit && npm run test:e2e && npm run build
```

Expected: every command exits 0. `test:unit` includes the `src/catalog/*.test.ts` logic suites and
the component suites; `test:e2e` includes the catalog specs and their axe scans (SC-006).

## V2 — Manual walkthrough (5 minutes)

Run `npm run dev` and open the printed URL in a fresh private window (empty storage).

| # | Do | Expect | Covers |
|---|----|--------|--------|
| 1 | Open the page | Header "Library Catalog"; `h1` "Book catalog"; 6 sample books sorted A→Z; "The Mythical Man-Month" shows Year "Not known" | US1-AS1, AS5 |
| 2 | Reload | Same 6 books, same order | US1-AS2 |
| 3 | Tab to "Add book", press Enter; Save immediately | Focus in Title first; after Save: Title, Author and ISBN show messages, focus on Title; Copies defaulted to 1 is valid | US2-AS2, AS3, AS7 |
| 4 | Fill Title "Domain-Driven Design", Author "Eric Evans", ISBN `978-0-321-12521-7`, Year `2003`, Copies `2`; Save | Dialog closes, book listed in sorted position, focus on "Add book"; survives reload | US2-AS1, SC-002 |
| 5 | Add a book with ISBN `9780134685991` | "A book with this ISBN already exists." | US2-AS4 |
| 6 | Year = next year; Copies = `0` | Both messages shown at once | US2-AS5, AS6 |
| 7 | Press Escape in a partly filled form | Closes, nothing added, focus on "Add book" | US2-AS8 |
| 8 | Type `CLEAN` in search, then `fowler`, then `zzz`, then clear | Clean Code only; Refactoring only; "No books match “zzz”."; all books | US3 |
| 9 | Edit "Refactoring": change copies to 5, Save; reload | Updated value persists; focus on "Edit Refactoring" | US4-AS1, AS2 |
| 10 | Edit "Clean Code", Save without changes | No duplicate-ISBN error | US4-AS3 |
| 11 | Remove "Clean Code", Cancel; then Remove and confirm; reload | Cancel keeps it with focus on its Remove button; confirm removes it, focus on "Books (n)" heading; still gone after reload | US5-AS1–AS3 |
| 12 | Remove every book | "The catalog has no books yet."; reload keeps it empty (no samples) | US5-AS4, US1-AS3 |
| 13 | DevTools → Application → Local Storage: set `library-catalog` to `{oops`; reload | Sample books shown, no error | US1-AS4 |
| 14 | Device toolbar at 320 px; open the add form | No horizontal scroll; dialog fits and scrolls inside | FR-021, SC-005 |

## V3 — Search performance spot check (SC-003)

The e2e suite seeds 200 books and asserts the list narrows within 500 ms of a keystroke. To check
by hand, paste into the DevTools console (it builds 200 books with valid ISBN-13 check digits),
reload, and type in the search field:

```js
const isbn = (n) => { const b = `978${String(n).padStart(9, "0")}`; const s = [...b].reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0); return b + ((10 - (s % 10)) % 10); };
localStorage.setItem("library-catalog", JSON.stringify({ version: 1, books: Array.from({ length: 200 }, (_, i) => ({ id: `p${i}`, title: `Book ${i}`, author: `Author ${i % 17}`, isbn: isbn(i), year: null, copies: 1 })) }));
```

Expected: "Books (200)"; typing `Book 19` narrows the list immediately with no visible lag.
