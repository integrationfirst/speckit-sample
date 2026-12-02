import { useRef, type ReactNode } from "react";
import type { Book } from "../../catalog/types";
import { BookCover } from "./BookCover";
import { buttonStyles } from "./buttonStyles";
import { Modal } from "./Modal";
import { OpenLibraryCredit } from "./OpenLibraryCredit";

interface BookDetailsDialogProps {
  book: Book;
  onClose: () => void;
}

/** Rows in the UI contract order; a row is listed only when the book has the value. */
function rowsOf(book: Book): [term: string, value: ReactNode][] {
  const extras = book.openLibrary ?? {};
  const rows: [string, ReactNode | undefined][] = [
    ["Author", book.author],
    ["Publisher", extras.publisher],
    ["Publish date", extras.publishDate],
    ["Year", book.year === null ? undefined : String(book.year)],
    ["Pages", extras.pages === undefined ? undefined : String(extras.pages)],
    [
      "Subjects",
      extras.subjects === undefined ? undefined : (
        <ul className="list-disc space-y-0.5 pl-5">
          {extras.subjects.map((subject, index) => (
            // Subject names are not guaranteed to be unique.
            <li key={`${String(index)}:${subject}`}>{subject}</li>
          ))}
        </ul>
      ),
    ],
    ["ISBN", book.isbn],
    ["Copies", String(book.copies)],
  ];
  return rows.filter((row): row is [string, ReactNode] => row[1] !== undefined);
}

/** Read-only details view for one book (research R-08, UI contract "Details view"). */
export function BookDetailsDialog({ book, onClose }: BookDetailsDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const extras = book.openLibrary;

  return (
    <Modal title={book.title} onCancel={onClose} initialFocusRef={closeRef}>
      {extras?.subtitle !== undefined && (
        <p className="mt-1 break-words text-slate-700">{extras.subtitle}</p>
      )}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <BookCover coverId={extras?.coverId} title={book.title} size="medium" />
        <dl className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
          {rowsOf(book).map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="font-medium text-slate-600">{term}</dt>
              <dd className="min-w-0 break-words text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {extras?.url !== undefined && (
        <p className="mt-4">
          <a
            href={extras.url}
            className="text-blue-700 underline hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            View on Open Library
          </a>
        </p>
      )}
      {extras !== undefined && <OpenLibraryCredit />}
      <div className="mt-6 flex justify-end">
        <button
          ref={closeRef}
          type="button"
          className={buttonStyles.secondary}
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
