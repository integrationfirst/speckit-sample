import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Book } from "../../catalog/types";
import { BookListItem } from "./BookListItem";
import { noopActions } from "./testActions";

const BOOK: Book = {
  id: "b1",
  title: "Effective Java",
  author: "Joshua Bloch",
  isbn: "978-0-13-468599-1",
  year: 2017,
  copies: 2,
};

function renderItem(book: Book = BOOK, actions = noopActions()) {
  render(
    <ul>
      <BookListItem book={book} actions={actions} />
    </ul>,
  );
  return actions;
}

function detail(term: string): HTMLElement {
  const dt = screen.getByText(term, { selector: "dt" });
  const dd = dt.nextElementSibling;
  if (!(dd instanceof HTMLElement)) {
    throw new Error(`No value for ${term}`);
  }
  return dd;
}

describe("BookListItem", () => {
  it("US1-AS1 shows the title as a level-3 heading and all details", () => {
    renderItem();
    const item = screen.getByRole("listitem");

    expect(
      within(item).getByRole("heading", { level: 3, name: "Effective Java" }),
    ).toBeInTheDocument();
    expect(detail("Author")).toHaveTextContent("Joshua Bloch");
    expect(detail("ISBN")).toHaveTextContent("978-0-13-468599-1");
    expect(detail("Year")).toHaveTextContent("2017");
    expect(detail("Copies")).toHaveTextContent("2");
  });

  it("US1-AS5 shows a missing year as not known", () => {
    renderItem({ ...BOOK, year: null });

    expect(detail("Year")).toHaveTextContent("Not known");
  });

  it("US4-AS1 has an Edit button named after the book that requests editing it", () => {
    const actions = renderItem();
    const edit = screen.getByRole("button", { name: "Edit Effective Java" });

    expect(edit).toHaveTextContent("Edit");
    fireEvent.click(edit);

    expect(actions.onEdit).toHaveBeenCalledWith(BOOK.id);
  });

  it("US5-AS1 has a Remove button named after the book that requests removing it", () => {
    const actions = renderItem();
    const remove = screen.getByRole("button", { name: "Remove Effective Java" });

    expect(remove).toHaveTextContent("Remove");
    fireEvent.click(remove);

    expect(actions.onRemove).toHaveBeenCalledWith(BOOK.id);
  });
});
