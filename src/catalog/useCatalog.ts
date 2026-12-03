import { useState } from "react";
import { SAMPLE_BOOKS } from "./sampleBooks";
import { loadCatalog, saveCatalog } from "./storage";
import type { Book, BookFields, OpenLibraryDetails } from "./types";

function initialBooks(): readonly Book[] {
  const loaded = loadCatalog();
  return loaded.state === "stored" ? loaded.books : SAMPLE_BOOKS;
}

/** Owns the catalog for the page and stores every change (research R-03). */
export function useCatalog() {
  const [books, setBooks] = useState(initialBooks);

  function commit(next: readonly Book[]) {
    setBooks(next);
    saveCatalog(next);
  }

  /** Stores `openLibrary` only when given, so hand-entered books have no such property. */
  function addBook(fields: BookFields, openLibrary?: OpenLibraryDetails): Book {
    const book: Book =
      openLibrary === undefined
        ? { id: crypto.randomUUID(), ...fields }
        : { id: crypto.randomUUID(), ...fields, openLibrary };
    commit([...books, book]);
    return book;
  }

  /**
   * Replaces the editable core of book `id` (019 data-model.md "Extras update"):
   * `openLibrary` omitted keeps the stored extras (004 FR-003), an object replaces
   * them as a whole, `null` removes the property. Unknown id → no change, no write.
   */
  function updateBook(
    id: string,
    fields: BookFields,
    openLibrary?: OpenLibraryDetails | null,
  ): void {
    if (!books.some((book) => book.id === id)) {
      return;
    }
    commit(
      books.map((book) => {
        if (book.id !== id) {
          return book;
        }
        const next: Book = { ...book, ...fields, id };
        if (openLibrary === null) {
          // Removed, never stored as `undefined` (exactOptionalPropertyTypes).
          delete next.openLibrary;
        } else if (openLibrary !== undefined) {
          next.openLibrary = openLibrary;
        }
        return next;
      }),
    );
  }

  function removeBook(id: string): void {
    if (!books.some((book) => book.id === id)) {
      return;
    }
    commit(books.filter((book) => book.id !== id));
  }

  return { books, addBook, updateBook, removeBook };
}
