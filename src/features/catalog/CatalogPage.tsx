import { useEffect, useId, useRef, useState } from "react";
import {
  NO_YEAR_RANGE,
  filterBooks,
  filterBooksByYear,
  filterBySubjects,
  keepAvailable,
  normalizeYearRange,
  sortBooks,
  subjectOptions,
  yearOptions,
} from "../../catalog/catalog";
import type { BookFields, OpenLibraryDetails, YearRange } from "../../catalog/types";
import { useCatalog } from "../../catalog/useCatalog";
import { BookDetailsDialog } from "./BookDetailsDialog";
import { BookFormDialog } from "./BookFormDialog";
import { ConfirmRemoveDialog } from "./ConfirmRemoveDialog";
import { BookList } from "./BookList";
import type { BookButtonKind, BookItemActions } from "./BookListItem";
import { buttonStyles } from "./buttonStyles";
import { SearchField } from "./SearchField";
import { SubjectFilter } from "./SubjectFilter";
import { YearFilter } from "./YearFilter";

/** At most one dialog is open at a time (data-model.md "View state"). */
type DialogState =
  | null
  | { kind: "add" }
  | { kind: "details"; bookId: string }
  | { kind: "edit"; bookId: string }
  | { kind: "remove"; bookId: string };

/** Where focus goes once the dialog has closed (research R-05). */
type FocusTarget =
  | { kind: "add-button" }
  | { kind: "heading" }
  | { kind: BookButtonKind; bookId: string };

function buttonKey(kind: BookButtonKind, bookId: string): string {
  return `${kind}:${bookId}`;
}

export function CatalogPage() {
  const { books, addBook, updateBook, removeBook } = useCatalog();
  const [query, setQuery] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<readonly string[]>([]);
  const [subjectsSeenFor, setSubjectsSeenFor] = useState(books);
  const [yearRange, setYearRange] = useState<YearRange>(NO_YEAR_RANGE);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [announcement, setAnnouncement] = useState("");
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const bookButtons = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<FocusTarget | null>(null);

  const subjectOpts = subjectOptions(books);
  // When the catalog changes, drop selected subjects that no longer exist, in
  // this same render (story #36 research R-06: "adjust state while rendering").
  let selected = selectedSubjects;
  if (subjectsSeenFor !== books) {
    setSubjectsSeenFor(books);
    selected = keepAvailable(selectedSubjects, subjectOpts);
    if (selected !== selectedSubjects) {
      setSelectedSubjects(selected);
    }
  }

  useEffect(() => {
    if (dialog !== null) {
      return;
    }
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target === null) {
      return;
    }
    let element: HTMLElement | null | undefined;
    if (target.kind === "add-button") {
      element = addButtonRef.current;
    } else if (target.kind === "heading") {
      element = headingRef.current;
    } else {
      element = bookButtons.current.get(buttonKey(target.kind, target.bookId));
    }
    // The target may be hidden by the search; the heading always exists.
    (element ?? headingRef.current)?.focus();
  }, [dialog]);

  function closeDialog(target: FocusTarget) {
    pendingFocus.current = target;
    setDialog(null);
  }

  /** The add form never passes null; the widened type treats it as "no extras". */
  function handleAdd(fields: BookFields, openLibrary?: OpenLibraryDetails | null) {
    const book = addBook(fields, openLibrary ?? undefined);
    setAnnouncement(`Added “${book.title}”.`);
    closeDialog({ kind: "add-button" });
  }

  const actions: BookItemActions = {
    onDetails: (bookId) => {
      setDialog({ kind: "details", bookId });
    },
    onEdit: (bookId) => {
      setDialog({ kind: "edit", bookId });
    },
    onRemove: (bookId) => {
      setDialog({ kind: "remove", bookId });
    },
    buttonRef: (kind, bookId, element) => {
      const key = buttonKey(kind, bookId);
      if (element === null) {
        bookButtons.current.delete(key);
      } else {
        bookButtons.current.set(key, element);
      }
    },
  };

  const dialogBook =
    dialog === null || dialog.kind === "add"
      ? undefined
      : books.find((book) => book.id === dialog.bookId);
  const editingBook = dialog?.kind === "edit" ? dialogBook : undefined;
  const removingBook = dialog?.kind === "remove" ? dialogBook : undefined;
  const detailsBook = dialog?.kind === "details" ? dialogBook : undefined;

  // Clear any selected year that no longer exists, in this same render (research R-04).
  const yearOpts = yearOptions(books);
  const effectiveRange = normalizeYearRange(yearRange, yearOpts);
  if (effectiveRange !== yearRange) {
    setYearRange(effectiveRange);
  }
  const shownBooks = filterBooksByYear(
    filterBySubjects(filterBooks(sortBooks(books), query), selected),
    effectiveRange,
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <h1 className="text-3xl font-bold break-words sm:text-4xl">
        Book catalog
      </h1>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <SearchField value={query} onChange={setQuery} />
          {subjectOpts.length === 0 && (
            <p className="mt-1 text-sm text-slate-600">
              Subjects come from looking a book up on Open Library.
            </p>
          )}
        </div>
        {subjectOpts.length > 0 && (
          <SubjectFilter
            options={subjectOpts}
            selected={selected}
            onChange={setSelectedSubjects}
          />
        )}
        <button
          ref={addButtonRef}
          type="button"
          className={buttonStyles.primary}
          onClick={() => {
            setDialog({ kind: "add" });
          }}
        >
          Add book
        </button>
      </div>
      {yearOpts.length > 0 && (
        <YearFilter options={yearOpts} value={effectiveRange} onChange={setYearRange} />
      )}
      <section aria-labelledby={headingId} className="mt-8">
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Books ({books.length})
        </h2>
        <BookList
          books={shownBooks}
          totalCount={books.length}
          query={query}
          subjectsSelected={selected.length > 0}
          actions={actions}
        />
      </section>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {dialog?.kind === "add" && (
        <BookFormDialog
          books={books}
          onSave={handleAdd}
          onCancel={() => {
            closeDialog({ kind: "add-button" });
          }}
        />
      )}
      {editingBook !== undefined && (
        <BookFormDialog
          key={editingBook.id}
          book={editingBook}
          books={books}
          onSave={(fields, openLibrary) => {
            updateBook(editingBook.id, fields, openLibrary);
            closeDialog({ kind: "edit", bookId: editingBook.id });
          }}
          onCancel={() => {
            closeDialog({ kind: "edit", bookId: editingBook.id });
          }}
        />
      )}
      {detailsBook !== undefined && (
        <BookDetailsDialog
          book={detailsBook}
          onClose={() => {
            closeDialog({ kind: "details", bookId: detailsBook.id });
          }}
        />
      )}
      {removingBook !== undefined && (
        <ConfirmRemoveDialog
          book={removingBook}
          onConfirm={() => {
            removeBook(removingBook.id);
            setAnnouncement(`Removed “${removingBook.title}”.`);
            closeDialog({ kind: "heading" });
          }}
          onCancel={() => {
            closeDialog({ kind: "remove", bookId: removingBook.id });
          }}
        />
      )}
    </div>
  );
}
