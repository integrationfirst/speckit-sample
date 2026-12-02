import type { SearchResult } from "../../catalog/openLibrarySearch";
import { BookCover } from "./BookCover";

interface SearchResultListProps {
  results: readonly SearchResult[];
  onPick: (result: SearchResult) => void;
}

/**
 * Search results as real buttons (UI contract "Panel", research R-08, R-10).
 * Each name is its visible text; the cover is decorative. Text wraps so long
 * titles never force horizontal scrolling.
 */
export function SearchResultList({ results, onPick }: SearchResultListProps) {
  return (
    <ul aria-label="Open Library results" className="space-y-2">
      {results.map((result) => (
        <li key={result.key}>
          <button
            type="button"
            className="flex w-full gap-3 rounded-md border border-slate-300 bg-white p-2 text-left text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            onClick={() => {
              onPick(result);
            }}
          >
            <BookCover coverId={result.coverId} title={result.title} size="small" decorative />
            <span className="min-w-0 flex-1 break-words">
              <span className="block font-semibold">{result.title}</span>
              {result.author !== "" && (
                <>
                  {" "}
                  <span className="block text-sm text-slate-700">{result.author}</span>
                </>
              )}
              {result.firstPublishYear !== undefined && (
                <>
                  {" "}
                  <span className="block text-sm text-slate-700">
                    First published {result.firstPublishYear}
                  </span>
                </>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
