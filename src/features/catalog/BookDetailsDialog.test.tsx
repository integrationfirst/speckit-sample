import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { coverUrl } from "../../catalog/openLibrary";
import { STORAGE_KEY } from "../../catalog/storage";
import type { Book } from "../../catalog/types";
import { BookDetailsDialog } from "./BookDetailsDialog";

const SUBJECTS = [
  "Agile software development",
  "Computer software",
  "Reliability",
  "Software engineering",
  "Quality control",
];

const LOOKED_UP: Book = {
  id: "b1",
  title: "Clean Code",
  author: "Robert C. Martin",
  isbn: "9780132350884",
  year: 2008,
  copies: 3,
  openLibrary: {
    subtitle: "A Handbook of Agile Software Craftsmanship",
    publisher: "Prentice Hall, Pearson Education",
    publishDate: "July 2008",
    pages: 431,
    subjects: SUBJECTS,
    coverId: 8065615,
    url: "https://openlibrary.org/books/OL22853304M",
  },
};

const HAND_ENTERED: Book = {
  id: "b2",
  title: "Home Made",
  author: "Someone",
  isbn: "9780134685991",
  year: null,
  copies: 1,
};

function renderDetails(book: Book = LOOKED_UP) {
  const onClose = vi.fn();
  const result = render(<BookDetailsDialog book={book} onClose={onClose} />);
  return { onClose, ...result };
}

function terms(): string[] {
  return Array.from(screen.getByRole("dialog").querySelectorAll("dt")).map(
    (dt) => dt.textContent,
  );
}

function value(term: string): HTMLElement {
  const dt = screen.getByText(term, { selector: "dt" });
  const dd = dt.nextElementSibling;
  if (!(dd instanceof HTMLElement) || dd.tagName !== "DD") {
    throw new Error(`No value for ${term}`);
  }
  return dd;
}

describe("BookDetailsDialog", () => {
  it("AS3 is a dialog named by the title, with the subtitle under the heading and focus on Close", () => {
    renderDetails();

    const dialog = screen.getByRole("dialog", { name: "Clean Code" });
    const heading = within(dialog).getByRole("heading", { name: "Clean Code" });
    const subtitle = within(dialog).getByText("A Handbook of Agile Software Craftsmanship");
    expect(subtitle.tagName).toBe("P");
    expect(heading.nextElementSibling).toBe(subtitle);
    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("AS3 shows the medium cover and every field in the contract order", () => {
    renderDetails();

    expect(screen.getByRole("img", { name: "Cover of Clean Code" })).toHaveAttribute(
      "src",
      coverUrl(8065615, "M"),
    );
    expect(terms()).toEqual([
      "Author",
      "Publisher",
      "Publish date",
      "Year",
      "Pages",
      "Subjects",
      "ISBN",
      "Copies",
    ]);
    expect(value("Author")).toHaveTextContent("Robert C. Martin");
    expect(value("Publisher")).toHaveTextContent("Prentice Hall, Pearson Education");
    expect(value("Publish date")).toHaveTextContent("July 2008");
    expect(value("Year")).toHaveTextContent("2008");
    expect(value("Pages")).toHaveTextContent("431");
    expect(value("ISBN")).toHaveTextContent("9780132350884");
    expect(value("Copies")).toHaveTextContent("3");
    const subjects = within(value("Subjects")).getByRole("list");
    expect(
      within(subjects)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(SUBJECTS);
  });

  it("AS3 links to the book's Open Library page", () => {
    renderDetails();

    expect(screen.getByRole("link", { name: "View on Open Library" })).toHaveAttribute(
      "href",
      "https://openlibrary.org/books/OL22853304M",
    );
  });

  it("AS8 shows the credit for a looked-up book", () => {
    renderDetails();

    expect(screen.getByRole("link", { name: "Data from Open Library" })).toHaveAttribute(
      "href",
      "https://openlibrary.org/",
    );
  });

  it("AS6 the medium cover failing shows the aria-hidden placeholder and no image", () => {
    renderDetails();
    const dialog = screen.getByRole("dialog");

    fireEvent.error(screen.getByRole("img", { name: "Cover of Clean Code" }));

    expect(dialog.querySelector("img")).toBeNull();
    expect(dialog.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("AS7 a hand-entered book shows only Author, ISBN and Copies, a placeholder, and no Open Library links", () => {
    renderDetails(HAND_ENTERED);
    const dialog = screen.getByRole("dialog", { name: "Home Made" });

    expect(terms()).toEqual(["Author", "ISBN", "Copies"]);
    expect(dialog.querySelector("img")).toBeNull();
    expect(dialog.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText("Data from Open Library")).not.toBeInTheDocument();
    expect(screen.queryByText("View on Open Library")).not.toBeInTheDocument();
  });

  it("AS7 a hand-entered book with a year shows it", () => {
    renderDetails({ ...HAND_ENTERED, year: 1999 });

    expect(terms()).toEqual(["Author", "Year", "ISBN", "Copies"]);
    expect(value("Year")).toHaveTextContent("1999");
  });

  it("edge case Missing extra fields: only the extras the book has are shown", () => {
    renderDetails({
      ...HAND_ENTERED,
      openLibrary: {
        publisher: "Fixture Press",
        url: "https://openlibrary.org/books/OL1M",
      },
    });

    expect(terms()).toEqual(["Author", "Publisher", "ISBN", "Copies"]);
    expect(screen.getByRole("link", { name: "View on Open Library" })).toHaveAttribute(
      "href",
      "https://openlibrary.org/books/OL1M",
    );
    expect(screen.getByRole("link", { name: "Data from Open Library" })).toBeInTheDocument();
    expect(screen.getByRole("dialog").querySelector("img")).toBeNull();
  });

  it("an openLibrary without url shows the credit but no View on Open Library link", () => {
    renderDetails({ ...HAND_ENTERED, openLibrary: { pages: 10 } });

    expect(screen.queryByRole("link", { name: "View on Open Library" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Data from Open Library" })).toBeInTheDocument();
  });

  it("AS11 Close calls onClose", () => {
    const { onClose } = renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("AS11 Escape (the dialog cancel event) calls onClose", () => {
    const { onClose } = renderDetails();

    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("never changes the catalog", () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
