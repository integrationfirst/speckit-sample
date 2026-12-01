import type { Book } from "./types";

/** Books shown on the first visit or when stored data is unreadable (research R-11). */
export const SAMPLE_BOOKS: readonly Book[] = [
  {
    id: "sample-1",
    title: "Clean Code",
    author: "Robert C. Martin",
    isbn: "978-0-13-235088-4",
    year: 2008,
    copies: 3,
  },
  {
    id: "sample-2",
    title: "Design Patterns",
    author: "Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides",
    isbn: "0-201-63361-2",
    year: 1994,
    copies: 2,
  },
  {
    id: "sample-3",
    title: "Effective Java",
    author: "Joshua Bloch",
    isbn: "978-0-13-468599-1",
    year: 2017,
    copies: 2,
  },
  {
    id: "sample-4",
    title: "Refactoring",
    author: "Martin Fowler",
    isbn: "978-0-13-475759-9",
    year: 2018,
    copies: 1,
  },
  {
    id: "sample-5",
    title: "The Mythical Man-Month",
    author: "Frederick P. Brooks Jr.",
    isbn: "0-201-83595-9",
    year: null,
    copies: 1,
  },
  {
    id: "sample-6",
    title: "The Pragmatic Programmer",
    author: "David Thomas, Andrew Hunt",
    isbn: "978-0-13-595705-9",
    year: 2019,
    copies: 4,
  },
];
