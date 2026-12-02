import type { Book } from "../../catalog/types";
import { BookCover } from "./BookCover";
import { buttonStyles } from "./buttonStyles";

export type BookButtonKind = "details" | "edit" | "remove";

/** Per-book actions supplied by the catalog page. */
export interface BookItemActions {
  onDetails: (bookId: string) => void;
  onEdit: (bookId: string) => void;
  onRemove: (bookId: string) => void;
  /** Receives each action button so the page can move focus back to it (research R-05). */
  buttonRef: (
    kind: BookButtonKind,
    bookId: string,
    element: HTMLButtonElement | null,
  ) => void;
}

interface BookListItemProps {
  book: Book;
  actions: BookItemActions;
}

export function BookListItem({ book, actions }: BookListItemProps) {
  const details: [term: string, value: string][] = [
    ["Author", book.author],
    ["ISBN", book.isbn],
    ["Year", book.year === null ? "Not known" : String(book.year)],
    ["Copies", String(book.copies)],
  ];

  // Order is the tab order: Details, Edit, Remove (UI contract "Catalog list item").
  const buttons: {
    kind: BookButtonKind;
    label: string;
    name: string;
    onClick: (bookId: string) => void;
  }[] = [
    { kind: "details", label: "Details", name: `Details for ${book.title}`, onClick: actions.onDetails },
    { kind: "edit", label: "Edit", name: `Edit ${book.title}`, onClick: actions.onEdit },
    { kind: "remove", label: "Remove", name: `Remove ${book.title}`, onClick: actions.onRemove },
  ];

  return (
    <li className="flex gap-3 rounded-lg border border-slate-200 p-4">
      <BookCover coverId={book.openLibrary?.coverId} title={book.title} size="small" />
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-semibold break-words text-slate-900">
          {book.title}
        </h3>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {details.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="font-medium text-slate-600">{term}</dt>
              <dd className="min-w-0 break-words text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          {buttons.map(({ kind, label, name, onClick }) => (
            <button
              key={kind}
              ref={(element) => {
                actions.buttonRef(kind, book.id, element);
              }}
              type="button"
              aria-label={name}
              className={buttonStyles.secondary}
              onClick={() => {
                onClick(book.id);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </li>
  );
}
