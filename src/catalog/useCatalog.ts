import { useState } from "react";
import { SAMPLE_BOOKS } from "./sampleBooks";
import { loadCatalog, saveCatalog } from "./storage";
import type { Book, BookFields } from "./types";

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

  function addBook(fields: BookFields): Book {
    const book: Book = { id: crypto.randomUUID(), ...fields };
    commit([...books, book]);
    return book;
  }

  function updateBook(id: string, fields: BookFields): void {
    if (!books.some((book) => book.id === id)) {
      return;
    }
    commit(books.map((book) => (book.id === id ? { id, ...fields } : book)));
  }

  function removeBook(id: string): void {
    if (!books.some((book) => book.id === id)) {
      return;
    }
    commit(books.filter((book) => book.id !== id));
  }

  return { books, addBook, updateBook, removeBook };
}
