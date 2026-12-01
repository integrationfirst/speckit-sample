import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Book } from "../../catalog/types";
import { BookList } from "./BookList";
import { noopActions } from "./testActions";

function book(id: string, title: string): Book {
  return { id, title, author: "A", isbn: "9780134685991", year: null, copies: 1 };
}

describe("BookList", () => {
  it("renders one list item per book in the given order", () => {
    render(
      <BookList
        books={[book("1", "Zeta"), book("2", "Alpha")]}
        totalCount={2}
        query=""
        actions={noopActions()}
      />,
    );

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Zeta");
    expect(items[1]).toHaveTextContent("Alpha");
  });

  it("US1-AS3 shows the empty-catalog message and no list when there are no books", () => {
    render(<BookList books={[]} totalCount={0} query="" actions={noopActions()} />);

    expect(screen.getByText("The catalog has no books yet.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("US3-AS3 shows an announced no-results message, distinct from the empty catalog", () => {
    render(<BookList books={[]} totalCount={3} query="zzz" actions={noopActions()} />);

    expect(screen.getByRole("status")).toHaveTextContent("No books match “zzz”.");
    expect(
      screen.queryByText("The catalog has no books yet."),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
