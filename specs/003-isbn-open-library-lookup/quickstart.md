# Quickstart: validate the ISBN lookup

**Feature**: `003-isbn-open-library-lookup` | Contracts: [lookup-ui.md](./contracts/lookup-ui.md),
[lookup-modules.md](./contracts/lookup-modules.md)

## 1. Prerequisites

- Node.js `>=22.12`, then `npm ci`.
- Playwright Chromium installed once: `npx playwright install chromium`.
- No API key or environment variable is needed.

## 2. Automated gate (must all pass; no real Open Library calls)

```bash
npm run typecheck
npm run lint
npm run test:unit    # openLibrary, useIsbnLookup, IsbnLookup, BookFormDialog lookup tests
npm run test:e2e     # catalog-lookup.spec.ts + all existing catalog specs
npm run build
```

Expected: every command exits 0. `catalog-lookup.spec.ts` covers scenarios 1–14 with recorded
fixtures from `tests/fixtures/open-library/`; existing specs (`catalog-*.spec.ts`, `home.spec.ts`)
pass unchanged (SC-006).

Confirm no real network use: run `npm run test:unit` and `npm run test:e2e` with networking
disabled (e.g. offline machine) — results are identical.

## 3. Manual check (dev server, real Open Library — not part of the gate)

> **Note for the PR reviewer**: this check is not a task in `tasks.md`, because the automated
> implement step cannot reach the network. Run it on a machine with network access before approving
> the pull request. If the live answer for `9780132350884` differs from
> `tests/fixtures/open-library/clean-code.json`, ask for the fixture and research R-01 to be updated
> (see §4).

Needs network access. `npm run dev`, open the app, choose **Add book**:

| Step | Expected |
|------|----------|
| Type `12345`, choose **Look up on Open Library** | ISBN error "Enter a valid ISBN-10 or ISBN-13."; no request in DevTools › Network |
| Type `978-0-13-235088-4`, Tab to the button, press Enter | "Looking up…" then Title "Clean Code", Author "Robert C. Martin", Year 2008; ISBN still `978-0-13-235088-4`; Copies `1`; focus still on the button |
| Choose **Cancel** | Catalog unchanged (no "Clean Code" in the list) |
| DevTools › Network › Offline, look up again | "Couldn't reach Open Library." + **Try again**; fields unchanged |
| Back online, **Try again** | Fields filled; message gone |
| Resize to 320 px | No horizontal scroll |

## 4. Fixture drift

The second row of §3 doubles as the live check of research R-01: the real answer must give the same
three values as the recorded fixture. If Open Library's answer shape has changed, update
`tests/fixtures/open-library/clean-code.json` and research R-01 before merging.
