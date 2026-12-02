import { useCallback, useEffect, useRef, useState } from "react";
import { lookupIsbn, type LookupDetails } from "./openLibrary";
import type { OpenLibraryDetails } from "./types";

/** Receives the form strings and the extras to keep with the book (research R-05). */
export type OnFound = (
  details: LookupDetails,
  openLibrary: OpenLibraryDetails | undefined,
) => void;

export type LookupStatus = "idle" | "loading" | "filled" | "not-found" | "unreachable";

/** Exact live-region copy (data-model.md "LookupStatus"). */
export const LOOKUP_MESSAGES = {
  loading: "Looking up…",
  filled: "Details filled in from Open Library",
  notFound:
    "No book found for this ISBN on Open Library. You can enter the details yourself.",
  unreachable: "Couldn't reach Open Library.",
} as const;

/**
 * Lookup state for the add form (research R-05). One attempt at a time; an
 * attempt aborted by `cancel()` or unmount never changes status or calls onFound.
 */
export function useIsbnLookup(): {
  status: LookupStatus;
  start: (isbn: string, onFound: OnFound) => void;
  cancel: () => void;
} {
  const [status, setStatus] = useState<LookupStatus>("idle");
  const inFlight = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      inFlight.current?.abort();
      inFlight.current = null;
    },
    [],
  );

  const start = useCallback(
    (isbn: string, onFound: OnFound) => {
      if (inFlight.current !== null) {
        return;
      }
      const controller = new AbortController();
      inFlight.current = controller;
      setStatus("loading");
      void lookupIsbn(isbn, { signal: controller.signal }).then((outcome) => {
        if (inFlight.current !== controller) {
          return;
        }
        inFlight.current = null;
        switch (outcome.kind) {
          case "found":
            onFound(outcome.details, outcome.openLibrary);
            setStatus("filled");
            return;
          case "not-found":
            setStatus("not-found");
            return;
          case "unreachable":
            setStatus("unreachable");
            return;
          case "cancelled":
            return;
        }
      });
    },
    [],
  );

  const cancel = useCallback(() => {
    inFlight.current?.abort();
    inFlight.current = null;
    setStatus("idle");
  }, []);

  return { status, start, cancel };
}
