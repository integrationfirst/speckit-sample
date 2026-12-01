import { useEffect, useRef, useState } from "react";
import type {
  Book,
  BookField,
  BookFields,
  BookFormValues,
  ValidationErrors,
} from "../../catalog/types";
import {
  firstInvalidField,
  validateBookInput,
  validateField,
  type ValidationContext,
} from "../../catalog/validation";
import { buttonStyles } from "./buttonStyles";
import { Modal } from "./Modal";
import { TextField } from "./TextField";

interface BookFormDialogProps {
  /** The book being edited; omitted when adding. */
  book?: Book | undefined;
  /** Every book in the catalog, for the duplicate-ISBN rule. */
  books: readonly Book[];
  onSave: (fields: BookFields) => void;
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
    }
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
          const result = validateBookInput(values, context());
          if (result.ok) {
            onSave(result.value);
            return;
          }
          setErrors(result.errors);
          const first = firstInvalidField(result.errors);
          if (first !== undefined) {
            setFocusRequest({ field: first });
          }
        }}
      >
        {FIELDS.map(({ name, label, inputMode }) => (
          <TextField
            key={name}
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
          />
        ))}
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
