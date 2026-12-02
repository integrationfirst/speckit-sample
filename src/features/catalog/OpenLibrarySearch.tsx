import { useEffect, useId, useRef, useState } from "react";
import type { SearchResult } from "../../catalog/openLibrarySearch";
import {
  SEARCH_MESSAGES,
  useOpenLibrarySearch,
  type SearchStatus,
} from "../../catalog/useOpenLibrarySearch";
import { buttonStyles } from "./buttonStyles";
import { SearchResultList } from "./SearchResultList";

const NAME = "Search Open Library";

function statusText(status: SearchStatus, count: number): string {
  switch (status) {
    case "idle":
    case "searching":
      return "";
    case "results":
      return SEARCH_MESSAGES.count(count);
    case "no-results":
      return SEARCH_MESSAGES.noResults;
    case "unreachable":
      return SEARCH_MESSAGES.unreachable;
    case "timeout":
      return SEARCH_MESSAGES.timeout;
  }
}

interface OpenLibrarySearchProps {
  onPick: (result: SearchResult) => void;
}

/**
 * "Search Open Library" disclosure for the add form (UI contract, research
 * R-08). Closing unmounts the panel, which owns the search state, so a pending
 * search is cancelled and the query, results and messages reset.
 */
export function OpenLibrarySearch({ onPick }: OpenLibrarySearchProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={buttonStyles.secondary}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        {NAME}
      </button>
      {open && <SearchPanel id={panelId} onPick={onPick} />}
    </div>
  );
}

function SearchPanel({ id, onPick }: { id: string; onPick: (result: SearchResult) => void }) {
  const search = useOpenLibrarySearch();
  const [text, setText] = useState("");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus(); // AS1: focus moves to the field when the panel opens.
  }, []);

  return (
    <section
      id={id}
      aria-label={NAME}
      className="mt-2 space-y-2 rounded-md border border-slate-300 p-3"
    >
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-900">
        Title or author
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          search.setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault(); // AS13: never submits the add form.
          }
        }}
        className="block w-full rounded-md border border-slate-500 px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      />
      <p role="status" className="min-w-0 text-sm break-words text-slate-900">
        {statusText(search.status, search.results.length)}
      </p>
      {search.status === "results" && (
        <SearchResultList
          results={search.results}
          onPick={(result) => {
            // The form moves focus first, so it never falls to <body> when the list unmounts.
            onPick(result);
            search.dismiss();
          }}
        />
      )}
    </section>
  );
}
