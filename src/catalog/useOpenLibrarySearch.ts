import { useCallback, useEffect, useRef, useState } from "react";
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_MIN_LENGTH,
  searchOpenLibrary,
  type SearchResult,
} from "./openLibrarySearch";

export type SearchStatus =
  | "idle"
  | "searching"
  | "results"
  | "no-results"
  | "unreachable"
  | "timeout";

/** Exact status-line copy (data-model.md "Status line text"). */
export const SEARCH_MESSAGES = {
  noResults: "No books found on Open Library",
  unreachable: "Couldn't reach Open Library.",
  timeout: "Open Library is taking too long to answer.",
  count: (n: number): string => (n === 1 ? "1 result" : `${String(n)} results`),
} as const;

interface SearchState {
  status: SearchStatus;
  results: readonly SearchResult[];
}

const IDLE: SearchState = { status: "idle", results: [] };

/**
 * Title/author search state (research R-05): waits SEARCH_DEBOUNCE_MS after
 * the last change, needs SEARCH_MIN_LENGTH trimmed characters, keeps one
 * request at a time and applies only the current request's answer.
 */
export function useOpenLibrarySearch(): {
  status: SearchStatus;
  results: readonly SearchResult[];
  setQuery: (text: string) => void;
  dismiss: () => void;
} {
  const [state, setState] = useState<SearchState>(IDLE);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const send = useCallback((query: string) => {
    timer.current = null;
    const controller = new AbortController();
    inFlight.current = controller;
    setState({ status: "searching", results: [] });
    void searchOpenLibrary(query, { signal: controller.signal }).then((outcome) => {
      if (inFlight.current !== controller || outcome.kind === "cancelled") {
        return;
      }
      inFlight.current = null;
      setState(
        outcome.kind === "results"
          ? { status: "results", results: outcome.results }
          : { status: outcome.kind, results: [] },
      );
    });
  }, []);

  const setQuery = useCallback(
    (text: string) => {
      stop();
      const query = text.trim();
      if (query.length < SEARCH_MIN_LENGTH) {
        setState(IDLE);
        return;
      }
      // Earlier results stay while typing; they clear when the next search is sent.
      timer.current = setTimeout(() => {
        send(query);
      }, SEARCH_DEBOUNCE_MS);
    },
    [stop, send],
  );

  const dismiss = useCallback(() => {
    setState(IDLE);
  }, []);

  return { status: state.status, results: state.results, setQuery, dismiss };
}
