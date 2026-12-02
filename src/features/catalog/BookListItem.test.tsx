import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { coverUrl } from "../../catalog/openLibrary";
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

  it("AS2 a book with a cover id shows its small cover", () => {
    renderItem({ ...BOOK, openLibrary: { coverId: 42 } });

    expect(screen.getByRole("img", { name: "Cover of Effective Java" })).toHaveAttribute(
      "src",
      coverUrl(42, "S"),
    );
  });

  it("AS5 a hand-entered book shows the placeholder and no image", () => {
    renderItem();
    const item = screen.getByRole("listitem");

    expect(item.querySelector("img")).toBeNull();
    expect(item.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("AS3 has a Details button first, then Edit and Remove", () => {
    renderItem();

    expect(
      within(screen.getByRole("listitem"))
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Details for Effective Java", "Edit Effective Java", "Remove Effective Java"]);
  });

  it("AS3 the Details button shows Details and requests the book's details", () => {
    const actions = renderItem();
    const details = screen.getByRole("button", { name: "Details for Effective Java" });

    expect(details).toHaveTextContent(/^Details$/);
    fireEvent.click(details);

    expect(actions.onDetails).toHaveBeenCalledWith(BOOK.id);
  });

  it("registers the Details button for focus return", () => {
    const actions = renderItem();

    expect(actions.buttonRef).toHaveBeenCalledWith(
      "details",
      BOOK.id,
      screen.getByRole("button", { name: "Details for Effective Java" }),
    );
  });

  it("does not show the extra details in the list item", () => {
    renderItem({
      ...BOOK,
      openLibrary: {
        subtitle: "A Subtitle",
        publisher: "A Publisher",
        pages: 412,
        subjects: ["A Subject"],
        coverId: 42,
      },
    });

    expect(screen.queryByText("A Subtitle")).not.toBeInTheDocument();
    expect(screen.queryByText("A Publisher")).not.toBeInTheDocument();
    expect(screen.queryByText("412")).not.toBeInTheDocument();
    expect(screen.queryByText("A Subject")).not.toBeInTheDocument();
  });

  it("US5-AS1 has a Remove button named after the book that requests removing it", () => {
    const actions = renderItem();
    const remove = screen.getByRole("button", { name: "Remove Effective Java" });

    expect(remove).toHaveTextContent("Remove");
    fireEvent.click(remove);

    expect(actions.onRemove).toHaveBeenCalledWith(BOOK.id);
  });
});
