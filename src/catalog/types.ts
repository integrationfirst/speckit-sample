/** The editable core of a book (data-model.md "BookFields"). */
export interface BookFields {
  title: string;
  author: string;
  /** Display form as entered; its normalised form is a valid, unique ISBN. */
  isbn: string;
  /** `null` when the publication year is not known. */
  year: number | null;
  copies: number;
}

/**
 * Read-only extra details kept with a looked-up book (data-model.md
 * "OpenLibraryDetails"). Every property is optional; an empty object is never stored.
 */
export interface OpenLibraryDetails {
  subtitle?: string;
  /** Publisher names joined with ", ". */
  publisher?: string;
  /** Publish date exactly as given, e.g. "July 2008". */
  publishDate?: string;
  pages?: number;
  /** At most 5 subject names, in the record's order. */
  subjects?: string[];
  /** Open Library cover id; image URLs are built at render time. */
  coverId?: number;
  /** `https://openlibrary.org/books/OL…M`. */
  url?: string;
}

/** One title held by the library (data-model.md "Book"). */
export interface Book extends BookFields {
  id: string;
  /** Present only for books saved from a successful Open Library lookup. */
  openLibrary?: OpenLibraryDetails;
}

/** The catalog list's year selection (data-model.md "YearRange"). View state only, never stored. */
export interface YearRange {
  /** Inclusive lower bound; null = Any. */
  from: number | null;
  /** Inclusive upper bound; null = Any. */
  to: number | null;
  /** Show books with an unknown year while a range is active. */
  includeUnknown: boolean;
}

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
