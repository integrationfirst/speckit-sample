import { isValidIsbn, normalizeIsbn } from "./isbn";
import type {
  Book,
  BookField,
  BookFields,
  BookFormValues,
  ValidationErrors,
  ValidationResult,
} from "./types";

/** Exact message copy (research R-07). */
export const MESSAGES = {
  title: "Enter a title.",
  author: "Enter an author.",
  isbnInvalid: "Enter a valid ISBN-10 or ISBN-13.",
  isbnDuplicate: "A book with this ISBN already exists.",
  year: (currentYear: number) =>
    `Enter a 4-digit year no later than ${String(currentYear)}, or leave it empty.`,
  copies: "Copies must be a whole number of 1 or more.",
} as const;

export interface ValidationContext {
  books: readonly Book[];
  /** Id of the book being edited, so its own ISBN is not a duplicate. */
  editingId: string | null;
  currentYear: number;
}

const FIELD_ORDER: readonly BookField[] = [
  "title",
  "author",
  "isbn",
  "year",
  "copies",
];

/** Returns the message for one invalid field, or undefined when it is valid. */
export function validateField(
  field: BookField,
  values: BookFormValues,
  ctx: ValidationContext,
): string | undefined {
  const value = values[field].trim();
  switch (field) {
    case "title":
      return value === "" ? MESSAGES.title : undefined;
    case "author":
      return value === "" ? MESSAGES.author : undefined;
    case "isbn": {
      if (!isValidIsbn(value)) {
        return MESSAGES.isbnInvalid;
      }
      const normalized = normalizeIsbn(value);
      const taken = ctx.books.some(
        (book) =>
          book.id !== ctx.editingId && normalizeIsbn(book.isbn) === normalized,
      );
      return taken ? MESSAGES.isbnDuplicate : undefined;
    }
    case "year":
      if (value === "") {
        return undefined;
      }
      return /^[1-9]\d{3}$/.test(value) && Number(value) <= ctx.currentYear
        ? undefined
        : MESSAGES.year(ctx.currentYear);
    case "copies":
      return /^\d+$/.test(value) && Number(value) >= 1
        ? undefined
        : MESSAGES.copies;
  }
}

/** Validates the whole form (data-model.md "BookFormValues"). */
export function validateBookInput(
  values: BookFormValues,
  ctx: ValidationContext,
): ValidationResult {
  const errors: ValidationErrors = {};
  for (const field of FIELD_ORDER) {
    const message = validateField(field, values, ctx);
    if (message !== undefined) {
      errors[field] = message;
    }
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  const year = values.year.trim();
  const value: BookFields = {
    title: values.title.trim(),
    author: values.author.trim(),
    isbn: values.isbn.trim(),
    year: year === "" ? null : Number(year),
    copies: Number(values.copies.trim()),
  };
  return { ok: true, value };
}

/** Fields in form order, for focusing the first invalid one. */
export function firstInvalidField(errors: ValidationErrors): BookField | undefined {
  return FIELD_ORDER.find((field) => errors[field] !== undefined);
}
