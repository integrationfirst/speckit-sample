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

  it("AS8 shows the credit once, after the list, when a shown book has a cover", () => {
    render(
      <BookList
        books={[
          { ...book("1", "Zeta"), openLibrary: { coverId: 1 } },
          { ...book("2", "Alpha"), openLibrary: { coverId: 2 } },
          book("3", "Hand"),
        ]}
        totalCount={3}
        query=""
        actions={noopActions()}
      />,
    );

    const credits = screen.getAllByRole("link", { name: "Data from Open Library" });
    expect(credits).toHaveLength(1);
    expect(credits[0]).toHaveAttribute("href", "https://openlibrary.org/");
    const list = screen.getByRole("list");
    expect(
      list.compareDocumentPosition(credits[0] as Node) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(list).not.toContainElement(credits[0] ?? null);
  });

  it("AS8 shows no credit when no shown book has a cover", () => {
    render(
      <BookList
        books={[book("1", "Hand"), { ...book("2", "Extras only"), openLibrary: { pages: 10 } }]}
        totalCount={3}
        query="a"
        actions={noopActions()}
      />,
    );

    expect(
      screen.queryByRole("link", { name: "Data from Open Library" }),
    ).not.toBeInTheDocument();
  });

  it("AS8 shows no credit when the only book with a cover is filtered out", () => {
    render(<BookList books={[]} totalCount={1} query="zzz" actions={noopActions()} />);

    expect(
      screen.queryByRole("link", { name: "Data from Open Library" }),
    ).not.toBeInTheDocument();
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

  it("story #36 says the selected subjects are part of the no-results message", () => {
    render(
      <BookList
        books={[]}
        totalCount={3}
        query=" zzz "
        subjectsSelected
        actions={noopActions()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "No books match “zzz” in the selected subjects.",
    );
  });

  it("story #36 keeps the plain no-results message when no subject is selected", () => {
    render(
      <BookList
        books={[]}
        totalCount={3}
        query="zzz"
        subjectsSelected={false}
        actions={noopActions()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(/^No books match “zzz”\.$/);
  });
});
