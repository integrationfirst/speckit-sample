/** One title held by the library (data-model.md "Book"). */
export interface Book {
  id: string;
  title: string;
  author: string;
  /** Display form as entered; its normalised form is a valid, unique ISBN. */
  isbn: string;
  /** `null` when the publication year is not known. */
  year: number | null;
  copies: number;
}

export type BookFields = Omit<Book, "id">;

/** Raw text of each add/edit form input (data-model.md "BookFormValues"). */
export interface BookFormValues {
  title: string;
  author: string;
  isbn: string;
  year: string;
  copies: string;
}

export type BookField = keyof BookFormValues;

export type ValidationErrors = Partial<Record<BookField, string>>;

export type ValidationResult =
  | { ok: true; value: BookFields }
  | { ok: false; errors: ValidationErrors };
