# Module Contract: Open Library lookup

**Feature**: `003-isbn-open-library-lookup` | Types: [data-model.md](../data-model.md)

## `src/catalog/openLibrary.ts` (pure, no React)

```ts
export const OPEN_LIBRARY_ORIGIN = "https://openlibrary.org";
export const LOOKUP_TIMEOUT_MS = 10_000;

export interface LookupDetails { title: string; author: string; year: string }

export type LookupOutcome =
  | { kind: "found"; details: LookupDetails }
  | { kind: "not-found" }
  | { kind: "unreachable" }
  | { kind: "cancelled" };

/** URL for a normalised ISBN (research R-01). */
export function lookupUrl(normalizedIsbn: string): string;

/** Narrows one record to form strings (research R-02). Returns null if `entry` is not a plain object. */
export function toLookupDetails(entry: unknown): LookupDetails | null;

/** First 4-digit year in free text, or "" (research R-02). */
export function firstYear(text: string): string;

/** Never rejects (research R-03, R-04). `isbn` may contain hyphens/spaces; it is normalised. */
export function lookupIsbn(
  isbn: string,
  options?: {
    signal?: AbortSignal;
    fetchFn?: typeof fetch;   // default: globalThis.fetch
    timeoutMs?: number;       // default: LOOKUP_TIMEOUT_MS
  },
): Promise<LookupOutcome>;
```

Guarantees:

- Exactly one `fetchFn` call per `lookupIsbn` call, with `{ signal, headers: { Accept: "application/json" } }`.
- The request URL contains the normalised ISBN only (no hyphens/spaces; `x` → `X`).
- Resolves `cancelled` only when the caller's `signal` aborted; resolves `unreachable` on timeout.
- Timer is always cleared; no unhandled rejections.

## `src/catalog/useIsbnLookup.ts` (hook)

```ts
export type LookupStatus = "idle" | "loading" | "filled" | "not-found" | "unreachable";

export const LOOKUP_MESSAGES: {
  loading: "Looking up…";
  filled: "Details filled in from Open Library";
  notFound: "No book found for this ISBN on Open Library. You can enter the details yourself.";
  unreachable: "Couldn't reach Open Library.";
};

export function useIsbnLookup(): {
  status: LookupStatus;
  /** No-op while loading. Calls onFound only if this attempt was not cancelled. */
  start: (isbn: string, onFound: (details: LookupDetails) => void) => void;
  /** Aborts any in-flight attempt and returns to idle. */
  cancel: () => void;
};
```

Guarantees: aborts the in-flight request on unmount; a `cancelled` outcome never changes `status`
from what `cancel()` set and never calls `onFound`; state transitions follow
[data-model.md › LookupStatus](../data-model.md#lookupstatus-ui-state-owned-by-useisbnlookup).

## Changed existing modules

| Module | Change |
|--------|--------|
| `src/features/catalog/TextField.tsx` | Optional `action?: ReactNode` rendered beside the input in a wrapping row (research R-09) |
| `src/features/catalog/BookFormDialog.tsx` | Add mode only: ISBN `TextField` gets the lookup button as `action`; renders `IsbnLookup`; ISBN change calls `cancel()`; `onFound` replaces title/author/year and, if `submitted`, re-validates those three fields |
| `src/test/setup.ts` | `globalThis.fetch` defaults to a function rejecting "Unexpected network call" (research R-10) |
| `src/catalog/isbn.ts`, `validation.ts` | Unchanged (reused: `isValidIsbn`, `normalizeIsbn`, `MESSAGES.isbnInvalid`) |
