import type { Book } from "../../catalog/types";
import { BookListItem, type BookItemActions } from "./BookListItem";
import { OpenLibraryCredit } from "./OpenLibraryCredit";

interface BookListProps {
  /** Books to show, already sorted and filtered. */
  books: readonly Book[];
  /** Number of books in the whole catalog. */
  totalCount: number;
  /** Current search text. */
  query: string;
  /** True while the Subject filter has a selection (story #36 research R-08). */
  subjectsSelected?: boolean;
  actions: BookItemActions;
}

export function BookList({
  books,
  totalCount,
  query,
  subjectsSelected = false,
  actions,
}: BookListProps) {
  const noResults = totalCount > 0 && books.length === 0;
  const noResultsText = subjectsSelected
    ? `No books match “${query.trim()}” in the selected subjects.`
    : `No books match “${query.trim()}”.`;

  return (
    <>
      {/* Always rendered so screen readers announce the text when it appears (FR-010). */}
      <p
        role="status"
        className={noResults ? "mt-4 break-words text-slate-600" : "sr-only"}
      >
        {noResults ? noResultsText : ""}
      </p>
      {totalCount === 0 && (
        <p className="mt-4 text-slate-600">The catalog has no books yet.</p>
      )}
      {books.length > 0 && (
        <ul className="mt-4 space-y-3">
          {books.map((book) => (
            <BookListItem key={book.id} book={book} actions={actions} />
          ))}
        </ul>
      )}
      {/* Credit once per view, only while a shown book displays an Open Library cover (R-09). */}
      {books.some((book) => book.openLibrary?.coverId !== undefined) && (
        <OpenLibraryCredit />
      )}
    </>
  );
}
