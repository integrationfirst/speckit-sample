import type { Book } from "../../catalog/types";
import { buttonStyles } from "./buttonStyles";

export type BookButtonKind = "edit" | "remove";

/** Per-book actions supplied by the catalog page. */
export interface BookItemActions {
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

  return (
    <li className="rounded-lg border border-slate-200 p-4">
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
        <button
          ref={(element) => {
            actions.buttonRef("edit", book.id, element);
          }}
          type="button"
          aria-label={`Edit ${book.title}`}
          className={buttonStyles.secondary}
          onClick={() => {
            actions.onEdit(book.id);
          }}
        >
          Edit
        </button>
        <button
          ref={(element) => {
            actions.buttonRef("remove", book.id, element);
          }}
          type="button"
          aria-label={`Remove ${book.title}`}
          className={buttonStyles.secondary}
          onClick={() => {
            actions.onRemove(book.id);
          }}
        >
          Remove
        </button>
      </div>
    </li>
  );
}
