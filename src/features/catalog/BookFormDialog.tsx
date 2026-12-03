import { Fragment, useEffect, useRef, useState } from "react";
import { isValidIsbn } from "../../catalog/isbn";
import type { LookupDetails } from "../../catalog/openLibrary";
import type { SearchResult } from "../../catalog/openLibrarySearch";
import type {
  Book,
  BookField,
  BookFields,
  BookFormValues,
  OpenLibraryDetails,
  ValidationErrors,
} from "../../catalog/types";
import { useIsbnLookup } from "../../catalog/useIsbnLookup";
import {
  MESSAGES,
  firstInvalidField,
  validateBookInput,
  validateField,
  type ValidationContext,
} from "../../catalog/validation";
import { buttonStyles } from "./buttonStyles";
import { IsbnLookupButton, IsbnLookupStatus } from "./IsbnLookup";
import { Modal } from "./Modal";
import { OpenLibrarySearch } from "./OpenLibrarySearch";
import { TextField } from "./TextField";

/** Fields an Open Library lookup replaces; ISBN and copies are never touched (FR-005, FR-006). */
const LOOKUP_FIELDS = ["title", "author", "year"] as const satisfies readonly BookField[];

/** Fields a search pick replaces; year comes from the edition lookup, copies never (005 R-06). */
const PICK_FIELDS = ["title", "author", "isbn"] as const satisfies readonly BookField[];

/** Shown in the ISBN status line after picking a result without an ISBN (005 R-07). */
export const NO_ISBN_NOTICE = "This book has no ISBN on Open Library. Enter the ISBN by hand.";

interface BookFormDialogProps {
  /** The book being edited; omitted when adding. */
  book?: Book | undefined;
  /** Every book in the catalog, for the duplicate-ISBN rule. */
  books: readonly Book[];
  /**
   * Add:  the extras of the last lookup, unless the ISBN was edited since (003 FR-002); never null.
   * Edit: omitted = keep the stored extras; object = replace; null = remove (019 data-model.md).
   */
  onSave: (fields: BookFields, openLibrary?: OpenLibraryDetails | null) => void;
  onCancel: () => void;
}

const EMPTY_VALUES: BookFormValues = {
  title: "",
  author: "",
  isbn: "",
  year: "",
  copies: "1",
};

const FIELDS: readonly {
  name: BookField;
  label: string;
  inputMode?: "numeric";
}[] = [
  { name: "title", label: "Title" },
  { name: "author", label: "Author" },
  { name: "isbn", label: "ISBN" },
  { name: "year", label: "Publication year (optional)", inputMode: "numeric" },
  { name: "copies", label: "Copies", inputMode: "numeric" },
];

/** A successful lookup; `openLibrary` is undefined when the record had none of the extras. */
interface LookedUp {
  openLibrary: OpenLibraryDetails | undefined;
}

/**
 * The extras argument for `onSave` (019 data-model.md "Extras update").
 * Add: the looked-up extras or nothing. Edit: nothing keeps, an object replaces, null removes.
 */
function savedExtras(
  isAdd: boolean,
  lookedUp: LookedUp | null,
): OpenLibraryDetails | null | undefined {
  if (lookedUp === null) {
    return undefined;
  }
  if (isAdd) {
    return lookedUp.openLibrary;
  }
  return lookedUp.openLibrary ?? null;
}

function valuesOf(book: Book | undefined): BookFormValues {
  if (book === undefined) {
    return EMPTY_VALUES;
  }
  return {
    title: book.title,
    author: book.author,
    isbn: book.isbn,
    year: book.year === null ? "" : String(book.year),
    copies: String(book.copies),
  };
}

export function BookFormDialog({
  book,
  books,
  onSave,
  onCancel,
}: BookFormDialogProps) {
  const [values, setValues] = useState<BookFormValues>(() => valuesOf(book));
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ field: BookField } | null>(
    null,
  );
  const titleRef = useRef<HTMLInputElement>(null);
  const inputs = useRef<Partial<Record<BookField, HTMLInputElement | null>>>({});
  const isAdd = book === undefined;
  const lookup = useIsbnLookup();
  // The last successful lookup, or null when none applies (019 data-model.md "Edit-form lookup state").
  const [lookedUp, setLookedUp] = useState<LookedUp | null>(null);
  const lookupButtonRef = useRef<HTMLButtonElement>(null);
  // Hand-entry guidance after picking a search result without an ISBN (data-model.md "Add-form state").
  const [isbnNotice, setIsbnNotice] = useState<string | undefined>(undefined);
  // Read by the lookup's async callback, which may outlive the render that started it.
  const submittedRef = useRef(false);

  useEffect(() => {
    if (focusRequest !== null) {
      inputs.current[focusRequest.field]?.focus();
    }
  }, [focusRequest]);

  function context(): ValidationContext {
    return {
      books,
      editingId: book?.id ?? null,
      currentYear: new Date().getFullYear(),
    };
  }

  function change(field: BookField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (submitted) {
      setErrors((current) => ({
        ...current,
        [field]: validateField(field, next, context()),
      }));
    } else if (field === "isbn") {
      // Clear an ISBN error left by a lookup attempt before the first Save.
      setErrors((current) => {
        const next = { ...current };
        delete next.isbn;
        return next;
      });
    }
    if (field === "isbn") {
      lookup.cancel(); // FR-013: an answer for the old ISBN is never applied.
      setLookedUp(null); // FR-002: extras belong to the ISBN that was looked up.
      setIsbnNotice(undefined);
    }
  }

  /** Re-checks `fields` after a programmatic fill, once the form has been submitted. */
  function revalidate(fields: readonly BookField[], next: BookFormValues) {
    if (!submittedRef.current) {
      return;
    }
    const ctx = context();
    setErrors((current) => {
      let errors = current;
      for (const field of fields) {
        errors = { ...errors, [field]: validateField(field, next, ctx) };
      }
      return errors;
    });
  }

  /** From the edition looked up after a pick, only the year and the extras apply (005 R-06). */
  function applyEdition(details: LookupDetails, openLibrary: OpenLibraryDetails | undefined) {
    setValues((current) => ({ ...current, year: details.year }));
    setLookedUp({ openLibrary });
    // Each rule reads only its own field, so the year alone is enough here.
    revalidate(["year"], { ...EMPTY_VALUES, year: details.year });
  }

  /** Fills Title, Author and ISBN from a search result, then looks the ISBN up (005 R-06). */
  function applyPick(result: SearchResult) {
    lookup.cancel(); // An answer for an earlier ISBN is never applied.
    setLookedUp(null);
    const next: BookFormValues = {
      ...values,
      title: result.title,
      author: result.author,
      isbn: result.isbn ?? "",
    };
    setValues(next);
    if (submittedRef.current) {
      revalidate(PICK_FIELDS, next);
    } else {
      // Same as editing the ISBN before the first Save: drop a lookup's ISBN error.
      setErrors((current) => {
        const errors = { ...current };
        delete errors.isbn;
        return errors;
      });
    }
    // Focus moves now, before the results list unmounts, so it never falls to <body>.
    if (result.isbn === undefined) {
      setIsbnNotice(NO_ISBN_NOTICE);
      inputs.current.isbn?.focus();
      return;
    }
    setIsbnNotice(undefined);
    titleRef.current?.focus();
    lookup.start(result.isbn, applyEdition);
  }

  function applyLookup(details: LookupDetails, openLibrary: OpenLibraryDetails | undefined) {
    setValues((current) => ({ ...current, ...details }));
    setLookedUp({ openLibrary });
    revalidate(LOOKUP_FIELDS, { ...EMPTY_VALUES, ...details });
  }

  /** Shared by the lookup button and Try again; always reads the current ISBN (R-06, R-07). */
  function runLookup({ retry }: { retry: boolean }) {
    if (!isValidIsbn(values.isbn.trim())) {
      setErrors((current) => ({ ...current, isbn: MESSAGES.isbnInvalid }));
      setFocusRequest({ field: "isbn" });
      lookup.cancel();
      return;
    }
    if (retry) {
      // Try again unmounts as soon as the retry starts; move focus first so it
      // never falls to <body>, whatever the outcome (FR-012, research R-07).
      lookupButtonRef.current?.focus();
    }
    setIsbnNotice(undefined);
    lookup.start(values.isbn, applyLookup);
  }

  return (
    <Modal
      title={book === undefined ? "Add book" : `Edit ${book.title}`}
      onCancel={onCancel}
      initialFocusRef={titleRef}
    >
      <form
        noValidate
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          submittedRef.current = true;
          const result = validateBookInput(values, context());
          if (result.ok) {
            const extras = savedExtras(isAdd, lookedUp);
            if (extras === undefined) {
              onSave(result.value);
            } else {
              onSave(result.value, extras);
            }
            return;
          }
          setErrors(result.errors);
          const first = firstInvalidField(result.errors);
          if (first !== undefined) {
            setFocusRequest({ field: first });
          }
        }}
      >
        {isAdd && <OpenLibrarySearch onPick={applyPick} />}
        {FIELDS.map(({ name, label, inputMode }) => {
          // Both modes: the edit form refreshes a book the same way (019 research R-01).
          const withLookup = name === "isbn";
          return (
            <Fragment key={name}>
              <TextField
                ref={(el) => {
                  inputs.current[name] = el;
                  if (name === "title") {
                    titleRef.current = el;
                  }
                }}
                label={label}
                value={values[name]}
                inputMode={inputMode}
                error={errors[name]}
                onChange={(value) => {
                  change(name, value);
                }}
                action={
                  withLookup ? (
                    <IsbnLookupButton
                      ref={lookupButtonRef}
                      loading={lookup.status === "loading"}
                      onLookup={() => {
                        runLookup({ retry: false });
                      }}
                    />
                  ) : undefined
                }
              />
              {withLookup && (
                <IsbnLookupStatus
                  status={lookup.status}
                  notice={isbnNotice}
                  onRetry={() => {
                    runLookup({ retry: true });
                  }}
                />
              )}
            </Fragment>
          );
        })}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" className={buttonStyles.secondary} onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={buttonStyles.primary}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
