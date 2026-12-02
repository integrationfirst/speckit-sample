import { Fragment, useEffect, useRef, useState } from "react";
import { isValidIsbn } from "../../catalog/isbn";
import type { LookupDetails } from "../../catalog/openLibrary";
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
import { TextField } from "./TextField";

/** Fields an Open Library lookup replaces; ISBN and copies are never touched (FR-005, FR-006). */
const LOOKUP_FIELDS = ["title", "author", "year"] as const satisfies readonly BookField[];

interface BookFormDialogProps {
  /** The book being edited; omitted when adding. */
  book?: Book | undefined;
  /** Every book in the catalog, for the duplicate-ISBN rule. */
  books: readonly Book[];
  /** Add mode also passes the extras of the last lookup, unless the ISBN was edited since (FR-002). */
  onSave: (fields: BookFields, openLibrary?: OpenLibraryDetails) => void;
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
  // Extras from the last successful lookup (data-model.md "Add-form lookup state").
  const [lookedUp, setLookedUp] = useState<OpenLibraryDetails | undefined>(undefined);
  const lookupButtonRef = useRef<HTMLButtonElement>(null);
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
      setLookedUp(undefined); // FR-002: extras belong to the ISBN that was looked up.
    }
  }

  function applyLookup(details: LookupDetails, openLibrary: OpenLibraryDetails | undefined) {
    setValues((current) => ({ ...current, ...details }));
    setLookedUp(openLibrary);
    if (submittedRef.current) {
      const ctx = context();
      setErrors((current) => {
        let next = current;
        for (const field of LOOKUP_FIELDS) {
          next = {
            ...next,
            [field]: validateField(field, { ...EMPTY_VALUES, ...details }, ctx),
          };
        }
        return next;
      });
    }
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
            if (isAdd && lookedUp !== undefined) {
              onSave(result.value, lookedUp);
            } else {
              onSave(result.value);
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
        {FIELDS.map(({ name, label, inputMode }) => {
          const withLookup = isAdd && name === "isbn";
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
