import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import cleanCode from "../../../tests/fixtures/open-library/clean-code.json";
import fullDetails from "../../../tests/fixtures/open-library/full-details.json";
import { STORAGE_KEY } from "../../catalog/storage";
import { MESSAGES } from "../../catalog/validation";
import { CatalogPage } from "./CatalogPage";

const SORTED_SAMPLE_TITLES = [
  "Clean Code",
  "Design Patterns",
  "Effective Java",
  "Refactoring",
  "The Mythical Man-Month",
  "The Pragmatic Programmer",
];

function listedTitles(): string[] {
  return screen
    .queryAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
}

describe("CatalogPage: browse", () => {
  it("US1-AS1 shows the page heading and the sample books sorted by title", () => {
    render(<CatalogPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Book catalog" }),
    ).toBeInTheDocument();
    const section = screen.getByRole("region", { name: "Books (6)" });
    expect(within(section).getAllByRole("listitem")).toHaveLength(6);
    expect(listedTitles()).toEqual(SORTED_SAMPLE_TITLES);
  });

  it("US1-AS3 shows the empty state for a stored empty catalog", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, books: [] }),
    );

    render(<CatalogPage />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Books (0)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The catalog has no books yet.")).toBeInTheDocument();
    expect(listedTitles()).toEqual([]);
  });
});

function storedTitles(): string[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return [];
  }
  const parsed = JSON.parse(raw) as { books: { title: string }[] };
  return parsed.books.map((b) => b.title);
}

function openAddForm() {
  fireEvent.click(screen.getByRole("button", { name: "Add book" }));
  return screen.getByRole("dialog", { name: "Add book" });
}

function fill(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

const NEW_BOOK = {
  Title: "Domain-Driven Design",
  Author: "Eric Evans",
  ISBN: "978-0-321-12521-7",
  "Publication year (optional)": "2003",
  Copies: "2",
};

describe("CatalogPage: add", () => {
  it("US2-AS1 adds a valid book in sorted position, stores it, announces it and focuses Add book", () => {
    render(<CatalogPage />);
    openAddForm();
    fill(NEW_BOOK);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedTitles()).toEqual([
      "Clean Code",
      "Design Patterns",
      "Domain-Driven Design",
      "Effective Java",
      "Refactoring",
      "The Mythical Man-Month",
      "The Pragmatic Programmer",
    ]);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Books (7)");
    expect(storedTitles()).toContain("Domain-Driven Design");
    expect(screen.getByRole("button", { name: "Add book" })).toHaveFocus();
    expect(screen.getByText("Added “Domain-Driven Design”.")).toBeInTheDocument();
  });

  it("US2-AS4 blocks a duplicate ISBN and leaves the catalog and storage unchanged", () => {
    render(<CatalogPage />);
    openAddForm();
    fill({ ...NEW_BOOK, ISBN: "9780132350884" });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("ISBN")).toHaveAccessibleDescription(
      MESSAGES.isbnDuplicate,
    );
    expect(listedTitles()).toHaveLength(6);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("story #16 AS2 saving after an Open Library lookup adds the book like a hand-typed add", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, books: [] }));
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(cleanCode), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    render(<CatalogPage />);
    openAddForm();
    fill({ ISBN: "9780132350884" });

    fireEvent.click(screen.getByRole("button", { name: "Look up on Open Library" }));
    expect(
      await screen.findByText("Details filled in from Open Library"),
    ).toBeInTheDocument();
    expect(listedTitles()).not.toContain("Clean Code");
    expect(storedTitles()).toEqual([]);
    fill({ Copies: "3" });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedTitles()).toEqual(["Clean Code"]);
    const row = within(screen.getByRole("listitem"));
    expect(row.getByText("Robert C. Martin")).toBeInTheDocument();
    expect(row.getByText("9780132350884")).toBeInTheDocument();
    expect(row.getByText("2008")).toBeInTheDocument();
    expect(row.getByText("3")).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as {
      books: Record<string, unknown>[];
    };
    expect(stored.books).toEqual([
      {
        id: expect.any(String) as unknown,
        title: "Clean Code",
        author: "Robert C. Martin",
        isbn: "9780132350884",
        year: 2008,
        copies: 3,
        // Story #17 AS1: a looked-up book also keeps its Open Library extras.
        openLibrary: {
          subtitle: "a handbook of agile software craftsmanship",
          publisher: "Prentice Hall",
          publishDate: "2008",
          pages: 431,
          url: "https://openlibrary.org/books/OL22853304M",
        },
      },
    ]);
    expect(screen.getByText("Added “Clean Code”.")).toBeInTheDocument();
  });

  it("US2-AS8 cancel discards input and returns focus to Add book", () => {
    render(<CatalogPage />);
    openAddForm();
    fill({ Title: "Half done" });

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedTitles()).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Add book" })).toHaveFocus();
  });

  it("US2-AS8 Escape discards input and returns focus to Add book", () => {
    render(<CatalogPage />);
    const dialog = openAddForm();
    fill({ Title: "Half done" });

    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedTitles()).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Add book" })).toHaveFocus();
  });
});

function search(value: string) {
  fireEvent.change(
    screen.getByRole("searchbox", { name: "Search by title or author" }),
    { target: { value } },
  );
}

describe("CatalogPage: search", () => {
  it("US3-AS1 narrows the list by part of a title in any case, keeping title order", () => {
    render(<CatalogPage />);

    search("pat");
    expect(listedTitles()).toEqual(["Design Patterns"]);

    search("THE");
    expect(listedTitles()).toEqual([
      "The Mythical Man-Month",
      "The Pragmatic Programmer",
    ]);
  });

  it("US3-AS2 matches part of an author's name", () => {
    render(<CatalogPage />);

    search("fowler");

    expect(listedTitles()).toEqual(["Refactoring"]);
  });

  it("US3-AS3 shows an announced no-results message and keeps the total count", () => {
    render(<CatalogPage />);

    search("zzz");

    expect(listedTitles()).toEqual([]);
    expect(screen.getByText("No books match “zzz”.")).toHaveAttribute(
      "role",
      "status",
    );
    expect(
      screen.queryByText("The catalog has no books yet."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Books (6)" }),
    ).toBeInTheDocument();
  });

  it("US3-AS4 clearing the search shows every book again", () => {
    render(<CatalogPage />);
    search("fowler");

    search("");

    expect(listedTitles()).toEqual(SORTED_SAMPLE_TITLES);
  });

  it("keeps applying the search after a book is added", () => {
    render(<CatalogPage />);
    search("clean");
    openAddForm();
    fill(NEW_BOOK);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(listedTitles()).toEqual(["Clean Code"]);
    expect(
      screen.getByRole("heading", { level: 2, name: "Books (7)" }),
    ).toBeInTheDocument();
  });
});

function openEditForm(title: string) {
  fireEvent.click(screen.getByRole("button", { name: `Edit ${title}` }));
  return screen.getByRole("dialog", { name: `Edit ${title}` });
}

describe("CatalogPage: edit", () => {
  it("US4-AS2 saves a change, re-sorts, stores it and focuses the book's Edit button", () => {
    render(<CatalogPage />);
    openEditForm("Clean Code");
    fill({ Title: "Zen of Code", Copies: "9" });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedTitles()).toEqual([
      "Design Patterns",
      "Effective Java",
      "Refactoring",
      "The Mythical Man-Month",
      "The Pragmatic Programmer",
      "Zen of Code",
    ]);
    expect(storedTitles()).toContain("Zen of Code");
    expect(storedTitles()).not.toContain("Clean Code");
    expect(screen.getByRole("button", { name: "Edit Zen of Code" })).toHaveFocus();
  });

  it("moves focus to the list heading when the edited book no longer matches the search", () => {
    render(<CatalogPage />);
    search("clean");
    openEditForm("Clean Code");
    fill({ Title: "Zen of Software" });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(listedTitles()).toEqual([]);
    expect(
      screen.getByRole("heading", { level: 2, name: "Books (6)" }),
    ).toHaveFocus();
  });

  it("US4-AS4 blocks invalid changes and leaves the catalog unchanged", () => {
    render(<CatalogPage />);
    openEditForm("Refactoring");
    fill({ Title: " ", Copies: "0" });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAccessibleDescription(MESSAGES.title);
    expect(screen.getByLabelText("Copies")).toHaveAccessibleDescription(
      MESSAGES.copies,
    );
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("US4-AS5 cancel leaves the book unchanged and focuses its Edit button", () => {
    render(<CatalogPage />);
    openEditForm("Refactoring");
    fill({ Title: "Changed" });

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(listedTitles()).toEqual(SORTED_SAMPLE_TITLES);
    expect(screen.getByRole("button", { name: "Edit Refactoring" })).toHaveFocus();
  });

  it("US4-AS5 Escape leaves the book unchanged and focuses its Edit button", () => {
    render(<CatalogPage />);
    const dialog = openEditForm("Refactoring");
    fill({ Title: "Changed" });

    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(listedTitles()).toEqual(SORTED_SAMPLE_TITLES);
    expect(screen.getByRole("button", { name: "Edit Refactoring" })).toHaveFocus();
  });
});

function openDetails(title: string) {
  fireEvent.click(screen.getByRole("button", { name: `Details for ${title}` }));
  return screen.getByRole("dialog", { name: title });
}

describe("CatalogPage: details", () => {
  it("AS11 Details opens the dialog with focus on Close; Close returns focus to the Details button", () => {
    render(<CatalogPage />);

    const dialog = openDetails("Refactoring");
    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Details for Refactoring" })).toHaveFocus();
  });

  it("AS11 Escape closes the details and returns focus to the Details button", () => {
    render(<CatalogPage />);
    const dialog = openDetails("Refactoring");

    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Details for Refactoring" })).toHaveFocus();
  });

  it("opening and closing Details does not write to storage", () => {
    render(<CatalogPage />);
    const dialog = openDetails("Clean Code");

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("AS8 the list credit follows the search: hidden when the only book with a cover is filtered out", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 2,
        books: [
          {
            id: "c",
            title: "Covered",
            author: "A",
            isbn: "9780132350884",
            year: null,
            copies: 1,
            openLibrary: { coverId: 5 },
          },
          {
            id: "h",
            title: "Hand Made",
            author: "B",
            isbn: "9780134685991",
            year: null,
            copies: 1,
          },
        ],
      }),
    );
    render(<CatalogPage />);
    expect(screen.getByRole("link", { name: "Data from Open Library" })).toBeInTheDocument();

    search("hand");

    expect(listedTitles()).toEqual(["Hand Made"]);
    expect(
      screen.queryByRole("link", { name: "Data from Open Library" }),
    ).not.toBeInTheDocument();
  });

  it("FR-003 after lookup and save, editing copies keeps the cover and the details", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, books: [] }));
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(fullDetails), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    render(<CatalogPage />);
    openAddForm();
    fill({ ISBN: "9780132350884" });
    fireEvent.click(screen.getByRole("button", { name: "Look up on Open Library" }));
    expect(
      await screen.findByText("Details filled in from Open Library"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("img", { name: "Cover of Clean Code" })).toBeInTheDocument();

    openEditForm("Clean Code");
    fill({ Copies: "5" });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("img", { name: "Cover of Clean Code" })).toBeInTheDocument();
    const dialog = openDetails("Clean Code");
    expect(within(dialog).getByText("A Handbook of Agile Software Craftsmanship")).toBeInTheDocument();
    expect(within(dialog).getByText("Prentice Hall, Pearson Education")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "View on Open Library" })).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as {
      version: number;
      books: { copies: number; openLibrary?: { coverId?: number } }[];
    };
    expect(stored.version).toBe(2);
    expect(stored.books[0]?.copies).toBe(5);
    expect(stored.books[0]?.openLibrary?.coverId).toBe(8065615);
  });
});

function openRemoveConfirmation(title: string) {
  fireEvent.click(screen.getByRole("button", { name: `Remove ${title}` }));
  return screen.getByRole("dialog", { name: "Remove book?" });
}

describe("CatalogPage: remove", () => {
  it("US5-AS2 confirming removes and stores, announces it and focuses the list heading", () => {
    render(<CatalogPage />);
    const dialog = openRemoveConfirmation("Clean Code");

    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listedTitles()).not.toContain("Clean Code");
    expect(storedTitles()).toHaveLength(5);
    expect(storedTitles()).not.toContain("Clean Code");
    const heading = screen.getByRole("heading", { level: 2, name: "Books (5)" });
    expect(heading).toHaveFocus();
    expect(screen.getByText("Removed “Clean Code”.")).toBeInTheDocument();
  });

  it("US5-AS3 cancel keeps the book and focuses its Remove button", () => {
    render(<CatalogPage />);
    const dialog = openRemoveConfirmation("Clean Code");

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(listedTitles()).toEqual(SORTED_SAMPLE_TITLES);
    expect(screen.getByRole("button", { name: "Remove Clean Code" })).toHaveFocus();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("US5-AS3 Escape keeps the book and focuses its Remove button", () => {
    render(<CatalogPage />);
    const dialog = openRemoveConfirmation("Clean Code");

    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(listedTitles()).toEqual(SORTED_SAMPLE_TITLES);
    expect(screen.getByRole("button", { name: "Remove Clean Code" })).toHaveFocus();
  });

  it("US5-AS4 removing the only book shows the empty state", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        books: [
          {
            id: "only",
            title: "Only Book",
            author: "Someone",
            isbn: "9780134685991",
            year: null,
            copies: 1,
          },
        ],
      }),
    );
    render(<CatalogPage />);
    const dialog = openRemoveConfirmation("Only Book");

    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(screen.getByText("The catalog has no books yet.")).toBeInTheDocument();
    expect(storedTitles()).toEqual([]);
  });

  it("never renders more than one dialog at a time", () => {
    render(<CatalogPage />);
    openRemoveConfirmation("Clean Code");

    fireEvent.click(screen.getByRole("button", { name: "Edit Refactoring" }));

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
});
