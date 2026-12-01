import type { Book } from "./types";

const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Sorts by title (case-insensitive), then author, then id (research R-09). */
export function sortBooks(books: readonly Book[]): Book[] {
  return [...books].sort(
    (a, b) =>
      collator.compare(a.title, b.title) ||
      collator.compare(a.author, b.author) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/**
 * Keeps books whose title or author contains the trimmed query, ignoring
 * letter case. An empty query keeps every book (research R-09).
 */
export function filterBooks(books: readonly Book[], query: string): Book[] {
  const needle = query.trim().toLocaleLowerCase("en");
  if (needle === "") {
    return [...books];
  }
  return books.filter(
    (book) =>
      book.title.toLocaleLowerCase("en").includes(needle) ||
      book.author.toLocaleLowerCase("en").includes(needle),
  );
}
