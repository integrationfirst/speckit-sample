import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import cleanCode from "../../../tests/fixtures/open-library/clean-code.json";
import fullDetails from "../../../tests/fixtures/open-library/full-details.json";
import notFound from "../../../tests/fixtures/open-library/not-found.json";
import refactoring from "../../../tests/fixtures/open-library/refactoring.json";
import searchRefactoring from "../../../tests/fixtures/open-library/search-refactoring.json";
import sparse from "../../../tests/fixtures/open-library/sparse.json";
import { lookupUrl } from "../../catalog/openLibrary";
import { parseSearchBody, searchOpenLibrary } from "../../catalog/openLibrarySearch";
import { SAMPLE_BOOKS } from "../../catalog/sampleBooks";
import type { Book } from "../../catalog/types";
import { LOOKUP_MESSAGES } from "../../catalog/useIsbnLookup";
import { MESSAGES } from "../../catalog/validation";
import { BookFormDialog } from "./BookFormDialog";

// Only the "Search Open Library" block calls the search; every other block
// leaves the panel closed. The parser stays real (research R-11).
vi.mock("../../catalog/openLibrarySearch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../catalog/openLibrarySearch")>()),
  searchOpenLibrary: vi.fn(),
}));

function renderAdd() {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(
    <BookFormDialog books={SAMPLE_BOOKS} onSave={onSave} onCancel={onCancel} />,
  );
  return { onSave, onCancel };
}

function field(label: string): HTMLInputElement {
  const el = screen.getByLabelText(label);
  if (!(el instanceof HTMLInputElement)) {
    throw new Error(`${label} is not an input`);
  }
  return el;
}

function type(label: string, value: string) {
  fireEvent.change(field(label), { target: { value } });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
}

describe("BookFormDialog: add", () => {
  it("opens as a dialog named Add book with the five fields and focus on Title", () => {
    renderAdd();

    expect(screen.getByRole("dialog", { name: "Add book" })).toBeInTheDocument();
    expect(field("Title")).toHaveValue("");
    expect(field("Author")).toHaveValue("");
    expect(field("ISBN")).toHaveValue("");
    expect(field("Publication year (optional)")).toHaveValue("");
    expect(field("Copies")).toHaveValue("1");
    expect(field("Title")).toHaveFocus();
  });

  it("US2-AS2 US2-AS7 shows every message at once, describes the fields and focuses the first invalid one", () => {
    const { onSave } = renderAdd();
    field("ISBN").focus();

    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("Title")).toHaveAttribute("aria-invalid", "true");
    expect(field("Title")).toHaveAccessibleDescription(MESSAGES.title);
    expect(field("Author")).toHaveAccessibleDescription(MESSAGES.author);
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnInvalid);
    expect(field("Copies")).not.toHaveAttribute("aria-invalid");
    expect(field("Title")).toHaveFocus();
  });

  it("US2-AS4 blocks an ISBN that already belongs to a book", () => {
    const { onSave } = renderAdd();
    type("Title", "Another");
    type("Author", "Someone");
    type("ISBN", "9780134685991");

    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnDuplicate);
    expect(field("ISBN")).toHaveFocus();
  });

  it("clears a field's message once it is corrected after a failed save", () => {
    renderAdd();
    save();

    type("Title", "Fixed");

    expect(field("Title")).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(MESSAGES.title)).not.toBeInTheDocument();
    expect(screen.getByText(MESSAGES.author)).toBeInTheDocument();
  });

  it("US2-AS1 saves trimmed, parsed values", () => {
    const { onSave } = renderAdd();
    type("Title", " Domain-Driven Design ");
    type("Author", "Eric Evans");
    type("ISBN", "978-0-321-12521-7");
    type("Publication year (optional)", "2003");
    type("Copies", "2");

    save();

    expect(onSave).toHaveBeenCalledWith({
      title: "Domain-Driven Design",
      author: "Eric Evans",
      isbn: "978-0-321-12521-7",
      year: 2003,
      copies: 2,
    });
  });

  it("US2-AS8 cancels with the Cancel button", () => {
    const { onCancel, onSave } = renderAdd();
    type("Title", "Half done");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("US2-AS8 cancels with Escape (the dialog cancel event)", () => {
    const { onCancel } = renderAdd();

    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("BookFormDialog: edit", () => {
  const mythical = SAMPLE_BOOKS.find((b) => b.id === "sample-5");
  const refactoring = SAMPLE_BOOKS.find((b) => b.id === "sample-4");
  if (mythical === undefined || refactoring === undefined) {
    throw new Error("sample books changed");
  }

  function renderEdit(book = refactoring) {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <BookFormDialog
        book={book}
        books={SAMPLE_BOOKS}
        onSave={onSave}
        onCancel={onCancel}
      />,
    );
    return { onSave, onCancel };
  }

  it("US4-AS1 is named after the book, prefilled and focused on Title", () => {
    renderEdit();

    expect(
      screen.getByRole("dialog", { name: "Edit Refactoring" }),
    ).toBeInTheDocument();
    expect(field("Title")).toHaveValue("Refactoring");
    expect(field("Author")).toHaveValue("Martin Fowler");
    expect(field("ISBN")).toHaveValue("978-0-13-475759-9");
    expect(field("Publication year (optional)")).toHaveValue("2018");
    expect(field("Copies")).toHaveValue("1");
    expect(field("Title")).toHaveFocus();
  });

  it("US4-AS1 shows a missing year as an empty field", () => {
    renderEdit(mythical);

    expect(field("Publication year (optional)")).toHaveValue("");
  });

  it("US4-AS3 saves without reporting the book's own ISBN as a duplicate", () => {
    const { onSave } = renderEdit();

    save();

    expect(onSave).toHaveBeenCalledWith({
      title: "Refactoring",
      author: "Martin Fowler",
      isbn: "978-0-13-475759-9",
      year: 2018,
      copies: 1,
    });
  });

  it("US4-AS4 blocks another book's ISBN", () => {
    const { onSave } = renderEdit();
    type("ISBN", "9780132350884");

    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnDuplicate);
  });
});

describe("ISBN lookup", () => {
  const LOOKUP = "Look up on Open Library";
  const YEAR = "Publication year (optional)";

  function jsonResponse(body: unknown): Response {
    return new Response(JSON.stringify(body), {
      headers: { "Content-Type": "application/json" },
    });
  }

  function answerWith(body: unknown) {
    return vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(jsonResponse(body)));
  }

  /** A fetch stub whose answer the test releases by hand. */
  function deferredFetch() {
    let release: (response: Response) => void = () => undefined;
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    return {
      spy,
      resolve: async (response: Response) => {
        await act(async () => {
          release(response);
          await Promise.resolve();
        });
      },
      signal: () => spy.mock.calls[0]?.[1]?.signal,
    };
  }

  function renderLookup(books: readonly Book[] = []) {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<BookFormDialog books={books} onSave={onSave} onCancel={onCancel} />);
    return { onSave, onCancel };
  }

  function lookupButton() {
    return screen.getByRole("button", { name: LOOKUP });
  }

  function lookUp() {
    fireEvent.click(lookupButton());
  }

  function status() {
    return screen.getByRole("status");
  }

  async function expectStatus(text: string) {
    await waitFor(() => {
      expect(status()).toHaveTextContent(text);
    });
  }

  it("AS1 fills title, author and year, keeps ISBN and copies, announces it and saves nothing", async () => {
    const spy = answerWith(cleanCode);
    const { onSave } = renderLookup(SAMPLE_BOOKS);
    type("ISBN", "9780132350884");
    type("Copies", "4");

    lookUp();

    expect(status()).toHaveTextContent(LOOKUP_MESSAGES.loading);
    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).toHaveValue("Clean Code");
    expect(field("Author")).toHaveValue("Robert C. Martin");
    expect(field(YEAR)).toHaveValue("2008");
    expect(field("ISBN")).toHaveValue("9780132350884");
    expect(field("Copies")).toHaveValue("4");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("AS3 replaces typed title, author and year but keeps the typed ISBN and copies", async () => {
    answerWith(cleanCode);
    renderLookup();
    type("Title", "My title");
    type("Author", "Me");
    type(YEAR, "1999");
    type("ISBN", "9780132350884");
    type("Copies", "2");

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).toHaveValue("Clean Code");
    expect(field("Author")).toHaveValue("Robert C. Martin");
    expect(field(YEAR)).toHaveValue("2008");
    expect(field("ISBN")).toHaveValue("9780132350884");
    expect(field("Copies")).toHaveValue("2");
  });

  it.each(["", "12345"])(
    "AS4 ISBN %j: no request, ISBN error, focus on ISBN, status empty",
    (isbn) => {
      const spy = answerWith(cleanCode);
      renderLookup();
      type("ISBN", isbn);

      lookUp();

      expect(spy).not.toHaveBeenCalled();
      expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnInvalid);
      expect(field("ISBN")).toHaveFocus();
      expect(status()).toHaveTextContent(/^$/);
    },
  );

  it("AS4 an invalid ISBN clears an earlier lookup message", async () => {
    answerWith({});
    renderLookup();
    type("ISBN", "9780132350884");
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.notFound);

    type("ISBN", "12345");
    lookUp();

    expect(status()).toHaveTextContent(/^$/);
  });

  it("AS5 not found: message, typed values kept, details can be entered and saved by hand", async () => {
    answerWith(notFound);
    const { onSave } = renderLookup();
    type("Title", "Kept");
    type("ISBN", "9780132350884");

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.notFound);
    expect(field("Title")).toHaveValue("Kept");
    expect(field("ISBN")).toHaveValue("9780132350884");
    type("Title", "Clean Code");
    type("Author", "Robert C. Martin");
    save();
    expect(onSave).toHaveBeenCalledWith({
      title: "Clean Code",
      author: "Robert C. Martin",
      isbn: "9780132350884",
      year: null,
      copies: 1,
    });
  });

  it("AS6 FR-010 unreachable: error and Try again, fields unchanged, save by hand works", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const { onSave } = renderLookup();
    type("Title", "Typed");
    type("Author", "Someone");
    type("ISBN", "9780132350884");

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.unreachable);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(field("Title")).toHaveValue("Typed");
    expect(field("Author")).toHaveValue("Someone");
    save();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("AS8 Try again fills the fields, removes the error and focuses the lookup button", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse(cleanCode));
    renderLookup();
    type("ISBN", "9780132350884");
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.unreachable);
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();

    fireEvent.click(retry);

    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).toHaveValue("Clean Code");
    expect(screen.queryByText(LOOKUP_MESSAGES.unreachable)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(lookupButton()).toHaveFocus();
  });

  it("T020 FR-012 AS13 Try again keeps focus in the form while loading and when the retry fails again", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderLookup();
    type("ISBN", "9780132350884");
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.unreachable);
    const deferred = deferredFetch();
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();

    fireEvent.click(retry);

    expect(status()).toHaveTextContent(LOOKUP_MESSAGES.loading);
    expect(lookupButton()).toHaveFocus();
    await deferred.resolve(new Response("oops", { status: 500 }));
    await expectStatus(LOOKUP_MESSAGES.unreachable);
    expect(lookupButton()).toHaveFocus();
  });

  it("T020 FR-012 Try again that ends in not found keeps focus on the lookup button", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse(notFound));
    renderLookup();
    type("ISBN", "9780132350884");
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.unreachable);
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();

    fireEvent.click(retry);

    await expectStatus(LOOKUP_MESSAGES.notFound);
    expect(lookupButton()).toHaveFocus();
  });

  it("AS10 a title-only record fills the title and clears typed author and year", async () => {
    answerWith(sparse);
    renderLookup();
    type("Author", "Typed author");
    type(YEAR, "1999");
    type("ISBN", "0-8044-2957-X");

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).toHaveValue("A Record With Only A Title");
    expect(field("Author")).toHaveValue("");
    expect(field(YEAR)).toHaveValue("");
  });

  it("AS12 a looked-up ISBN already in the catalog is blocked on Save", async () => {
    answerWith(cleanCode);
    const { onSave } = renderLookup(SAMPLE_BOOKS);
    type("ISBN", "9780132350884");

    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);
    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnDuplicate);
  });

  it("edge case ISBN formatting: requests without hyphens and keeps the field as typed", async () => {
    const spy = answerWith(cleanCode);
    renderLookup();
    type("ISBN", "978-0-13-235088-4");

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(spy).toHaveBeenCalledWith(lookupUrl("9780132350884"), expect.anything());
    expect(field("ISBN")).toHaveValue("978-0-13-235088-4");
  });

  it("edge case Repeated presses: pressing again while loading sends no second request", () => {
    const pending = deferredFetch();
    renderLookup();
    type("ISBN", "9780132350884");

    lookUp();
    lookUp();

    expect(pending.spy).toHaveBeenCalledTimes(1);
    expect(lookupButton()).toHaveAttribute("aria-disabled", "true");
  });

  it("FR-013 editing the ISBN while loading aborts, clears the status and applies nothing", async () => {
    const pending = deferredFetch();
    renderLookup();
    type("Title", "Typed");
    type("ISBN", "9780132350884");
    lookUp();
    expect(status()).toHaveTextContent(LOOKUP_MESSAGES.loading);

    type("ISBN", "97801323508");

    expect(pending.signal()?.aborted).toBe(true);
    expect(status()).toHaveTextContent(/^$/);
    await pending.resolve(jsonResponse(cleanCode));
    expect(field("Title")).toHaveValue("Typed");
    expect(field("Author")).toHaveValue("");
    expect(status()).toHaveTextContent(/^$/);
  });

  it("editing the ISBN after a result clears the status", async () => {
    answerWith(notFound);
    renderLookup();
    type("ISBN", "9780132350884");
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.notFound);

    type("ISBN", "9780132350885");

    expect(status()).toHaveTextContent(/^$/);
  });

  it("FR-013 closing the dialog while loading aborts the request and applies nothing", async () => {
    const pending = deferredFetch();
    const onSave = vi.fn();
    function Harness() {
      const [open, setOpen] = useState(true);
      return open ? (
        <BookFormDialog
          books={[]}
          onSave={onSave}
          onCancel={() => {
            setOpen(false);
          }}
        />
      ) : (
        <p>closed</p>
      );
    }
    render(<Harness />);
    type("ISBN", "9780132350884");
    lookUp();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("closed")).toBeInTheDocument();
    expect(pending.signal()?.aborted).toBe(true);
    await pending.resolve(jsonResponse(cleanCode));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("edge case Year that breaks a form rule: a future year is filled, then blocked on Save", async () => {
    const currentYear = new Date().getFullYear();
    answerWith({
      "ISBN:9780132350884": {
        title: "From The Future",
        authors: [{ name: "Time Traveller", url: "" }],
        publish_date: String(currentYear + 1),
      },
    });
    const { onSave } = renderLookup();
    type("ISBN", "9780132350884");

    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field(YEAR)).toHaveValue(String(currentYear + 1));
    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field(YEAR)).toHaveAccessibleDescription(MESSAGES.year(currentYear));
  });

  it("R-06 after a failed Save, a successful lookup clears the title and author errors", async () => {
    answerWith(cleanCode);
    renderLookup();
    type("ISBN", "9780132350884");
    save();
    expect(field("Title")).toHaveAccessibleDescription(MESSAGES.title);
    expect(field("Author")).toHaveAccessibleDescription(MESSAGES.author);

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).not.toHaveAttribute("aria-invalid");
    expect(field("Author")).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(MESSAGES.title)).not.toBeInTheDocument();
  });

  const FULL_EXTRAS = {
    subtitle: "A Handbook of Agile Software Craftsmanship",
    publisher: "Prentice Hall, Pearson Education",
    publishDate: "July 2008",
    pages: 431,
    subjects: [
      "Agile software development",
      "Computer software",
      "Reliability",
      "Software engineering",
      "Quality control",
    ],
    coverId: 8065615,
    url: "https://openlibrary.org/books/OL22853304M",
  };

  const CLEAN_CODE_FIELDS = {
    title: "Clean Code",
    author: "Robert C. Martin",
    isbn: "9780132350884",
    year: 2008,
    copies: 1,
  };

  it("AS1 Save after a lookup passes the extras to onSave", async () => {
    answerWith(fullDetails);
    const { onSave } = renderLookup();
    type("ISBN", "9780132350884");
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    save();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]).toEqual([CLEAN_CODE_FIELDS, FULL_EXTRAS]);
  });

  it.each([
    ["a different ISBN", "978-0-13-235088-4"],
    ["the same ISBN retyped", "9780132350884"],
  ])(
    "FR-002 editing the ISBN after a lookup (%s) saves no extras",
    async (_label, isbn) => {
      answerWith(fullDetails);
      const { onSave } = renderLookup();
      type("ISBN", "9780132350884");
      lookUp();
      await expectStatus(LOOKUP_MESSAGES.filled);

      type("ISBN", "978013235088");
      type("ISBN", isbn);
      save();

      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onSave.mock.calls[0]).toEqual([{ ...CLEAN_CODE_FIELDS, isbn }]);
    },
  );

  it("a hand-typed add with no lookup saves no extras", () => {
    const { onSave } = renderLookup();
    type("Title", "Clean Code");
    type("Author", "Robert C. Martin");
    type("ISBN", "9780132350884");
    type(YEAR, "2008");

    save();

    expect(onSave.mock.calls[0]).toEqual([CLEAN_CODE_FIELDS]);
  });

  it("Edit mode never passes extras to onSave", () => {
    const onSave = vi.fn();
    const book: Book = { id: "b1", ...CLEAN_CODE_FIELDS, openLibrary: FULL_EXTRAS };
    render(<BookFormDialog book={book} books={[book]} onSave={onSave} onCancel={vi.fn()} />);

    save();

    expect(onSave.mock.calls[0]).toEqual([CLEAN_CODE_FIELDS]);
  });
});

describe("Refresh", () => {
  const LOOKUP = "Look up on Open Library";
  const SEARCH = "Search Open Library";
  const YEAR = "Publication year (optional)";
  function sample(id: string): Book {
    const book = SAMPLE_BOOKS.find((b) => b.id === id);
    if (book === undefined) {
      throw new Error("sample books changed");
    }
    return book;
  }
  const CLEAN_CODE = sample("sample-1");
  const DESIGN_PATTERNS = sample("sample-2");

  const FULL_EXTRAS = {
    subtitle: "A Handbook of Agile Software Craftsmanship",
    publisher: "Prentice Hall, Pearson Education",
    publishDate: "July 2008",
    pages: 431,
    subjects: [
      "Agile software development",
      "Computer software",
      "Reliability",
      "Software engineering",
      "Quality control",
    ],
    coverId: 8065615,
    url: "https://openlibrary.org/books/OL22853304M",
  };

  /** Clean Code as saved after a lookup: ISBN as typed, the book's own copies. */
  const REFRESHED_FIELDS = {
    title: "Clean Code",
    author: "Robert C. Martin",
    isbn: "978-0-13-235088-4",
    year: 2008,
    copies: 3,
  };

  function jsonResponse(body: unknown): Response {
    return new Response(JSON.stringify(body), {
      headers: { "Content-Type": "application/json" },
    });
  }

  function answerWith(body: unknown) {
    return vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(jsonResponse(body)));
  }

  /** A fetch stub whose answer the test releases by hand. */
  function deferredFetch() {
    let release: (response: Response) => void = () => undefined;
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    return {
      spy,
      resolve: async (response: Response) => {
        await act(async () => {
          release(response);
          await Promise.resolve();
        });
      },
      signal: () => spy.mock.calls[0]?.[1]?.signal,
    };
  }

  function renderEdit(book: Book = CLEAN_CODE) {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <BookFormDialog book={book} books={SAMPLE_BOOKS} onSave={onSave} onCancel={onCancel} />,
    );
    return { onSave, onCancel };
  }

  function lookupButton() {
    return screen.getByRole("button", { name: LOOKUP });
  }

  function lookUp() {
    fireEvent.click(lookupButton());
  }

  function status() {
    return screen.getByRole("status");
  }

  async function expectStatus(text: string) {
    await waitFor(() => {
      expect(status()).toHaveTextContent(text);
    });
  }

  it("AS1 the edit form shows Look up on Open Library after the ISBN field and no Search Open Library", () => {
    renderEdit();

    expect(screen.getByRole("dialog", { name: "Edit Clean Code" })).toBeInTheDocument();
    const button = lookupButton();
    expect(button).toHaveAttribute("type", "button");
    expect(field("ISBN").compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(button.compareDocumentPosition(field(YEAR)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status()).toHaveTextContent(/^$/);
    expect(screen.queryByRole("button", { name: SEARCH })).not.toBeInTheDocument();
  });

  it('AS2 a lookup fills Title, Author and Year and announces "Details filled in from Open Library" without calling onSave', async () => {
    const spy = answerWith(fullDetails);
    const { onSave } = renderEdit();
    type("Title", "Old title");
    type("Author", "Old author");
    type(YEAR, "1999");

    lookUp();

    expect(status()).toHaveTextContent(LOOKUP_MESSAGES.loading);
    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).toHaveValue("Clean Code");
    expect(field("Author")).toHaveValue("Robert C. Martin");
    expect(field(YEAR)).toHaveValue("2008");
    expect(field("ISBN")).toHaveValue("978-0-13-235088-4");
    expect(field("Copies")).toHaveValue("3");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(lookupUrl("9780132350884"), expect.anything());
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Edit Clean Code" })).toBeInTheDocument();
  });

  it("AS4 Save passes the ISBN exactly as typed and the original copies", async () => {
    answerWith(fullDetails);
    const { onSave } = renderEdit();
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    save();

    expect(onSave).toHaveBeenCalledTimes(1);
    const [fields] = onSave.mock.calls[0] as [{ isbn: string; copies: number }];
    expect(fields.isbn).toBe("978-0-13-235088-4");
    expect(fields.copies).toBe(3);
  });

  it("AS6 not found shows the message and keeps every field; Save keeps extras", async () => {
    answerWith(notFound);
    const { onSave } = renderEdit();
    type("Title", "Kept");

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.notFound);
    expect(field("Title")).toHaveValue("Kept");
    expect(field("Author")).toHaveValue("Robert C. Martin");
    expect(field("ISBN")).toHaveValue("978-0-13-235088-4");
    expect(field(YEAR)).toHaveValue("2008");
    expect(field("Copies")).toHaveValue("3");
    save();
    expect(onSave.mock.calls[0]).toEqual([{ ...REFRESHED_FIELDS, title: "Kept" }]);
  });

  it("AS7 a network error shows the message and Try again and keeps every field", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const { onSave } = renderEdit();

    lookUp();

    await expectStatus(LOOKUP_MESSAGES.unreachable);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(field("Title")).toHaveValue("Clean Code");
    expect(field("Author")).toHaveValue("Robert C. Martin");
    expect(field("ISBN")).toHaveValue("978-0-13-235088-4");
    expect(field(YEAR)).toHaveValue("2008");
    expect(field("Copies")).toHaveValue("3");
    expect(onSave).not.toHaveBeenCalled();
  });

  it('AS8 an invalid ISBN shows "ISBN is not valid" and sends no request', () => {
    const spy = answerWith(fullDetails);
    renderEdit();
    type("ISBN", "12345");

    lookUp();

    expect(spy).not.toHaveBeenCalled();
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnInvalid);
    expect(field("ISBN")).toHaveFocus();
    expect(status()).toHaveTextContent(/^$/);
  });

  it("AS9 Save after a lookup is not blocked by the book's own ISBN", async () => {
    answerWith(fullDetails);
    const { onSave } = renderEdit();
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    save();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(field("ISBN")).not.toHaveAttribute("aria-invalid");
  });

  it("AS9 another book's ISBN is blocked after a lookup", async () => {
    answerWith(fullDetails);
    const { onSave } = renderEdit();
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    type("ISBN", DESIGN_PATTERNS.isbn);
    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnDuplicate);
  });

  it("AS10 the lookup button keeps focus while loading", () => {
    deferredFetch();
    renderEdit();
    lookupButton().focus();

    lookUp();

    expect(lookupButton()).toHaveAttribute("aria-disabled", "true");
    expect(lookupButton()).not.toBeDisabled();
    expect(lookupButton()).toHaveFocus();
    expect(status()).toHaveTextContent(LOOKUP_MESSAGES.loading);
  });

  it("edge case Save without a lookup passes no extras", () => {
    const book: Book = { ...CLEAN_CODE, openLibrary: FULL_EXTRAS };
    const { onSave } = renderEdit(book);

    save();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]).toEqual([REFRESHED_FIELDS]);
    expect(onSave.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("a successful lookup passes the extras object to onSave", async () => {
    answerWith(fullDetails);
    const { onSave } = renderEdit();
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    save();

    expect(onSave.mock.calls[0]).toEqual([REFRESHED_FIELDS, FULL_EXTRAS]);
  });

  it("edge case a record with no extras saves null", async () => {
    // sparse.json without its url/key: a title-only record has none of the extras.
    answerWith({ "ISBN:080442957X": { title: sparse["ISBN:080442957X"].title } });
    const book: Book = {
      ...CLEAN_CODE,
      isbn: "0-8044-2957-X",
      openLibrary: FULL_EXTRAS,
    };
    const { onSave } = renderEdit(book);

    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);
    expect(field("Title")).toHaveValue("A Record With Only A Title");
    expect(field(YEAR)).toHaveValue("");
    type("Author", "Someone");
    save();

    expect(onSave.mock.calls[0]).toEqual([
      {
        title: "A Record With Only A Title",
        author: "Someone",
        isbn: "0-8044-2957-X",
        year: null,
        copies: 3,
      },
      null,
    ]);
  });

  it("edge case a failed second lookup keeps the first lookup's values and extras", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(fullDetails))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { onSave } = renderEdit();
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    lookUp();
    await expectStatus(LOOKUP_MESSAGES.unreachable);

    expect(field("Title")).toHaveValue("Clean Code");
    save();
    expect(onSave.mock.calls[0]).toEqual([REFRESHED_FIELDS, FULL_EXTRAS]);
  });

  it("edge case editing the ISBN after a lookup saves no extras", async () => {
    answerWith(fullDetails);
    const book: Book = { ...CLEAN_CODE, title: "Old", author: "Old author", year: 1990 };
    const { onSave } = renderEdit(book);
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    type("ISBN", "9780132350884");
    save();

    expect(onSave.mock.calls[0]).toEqual([{ ...REFRESHED_FIELDS, isbn: "9780132350884" }]);
  });

  it("edge case editing the ISBN while loading applies nothing", async () => {
    const pending = deferredFetch();
    const book: Book = { ...CLEAN_CODE, title: "Old", author: "Old author" };
    const { onSave } = renderEdit(book);
    lookUp();

    type("ISBN", "9780132350884");

    expect(pending.signal()?.aborted).toBe(true);
    expect(status()).toHaveTextContent(/^$/);
    await pending.resolve(jsonResponse(fullDetails));
    expect(field("Title")).toHaveValue("Old");
    expect(field("Author")).toHaveValue("Old author");
    save();
    expect(onSave.mock.calls[0]).toEqual([
      { ...REFRESHED_FIELDS, title: "Old", author: "Old author", isbn: "9780132350884" },
    ]);
  });

  it("edge case a second press while loading sends no second request", () => {
    const pending = deferredFetch();
    renderEdit();

    lookUp();
    lookUp();

    expect(pending.spy).toHaveBeenCalledTimes(1);
  });

  it("edge case a record with no authors leaves Author empty and blocks Save", async () => {
    answerWith(sparse);
    const book: Book = { ...CLEAN_CODE, isbn: "0-8044-2957-X" };
    const { onSave } = renderEdit(book);
    lookUp();
    await expectStatus(LOOKUP_MESSAGES.filled);

    expect(field("Author")).toHaveValue("");
    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("Author")).toHaveAccessibleDescription(MESSAGES.author);
  });
});

describe("Search Open Library", () => {
  const SEARCH = "Search Open Library";
  const YEAR = "Publication year (optional)";
  const NOTICE = "This book has no ISBN on Open Library. Enter the ISBN by hand.";
  const REFACTORING = /^Refactoring /;
  const NO_ISBN = /^Working Effectively with Legacy Code/;
  const ISBN10_ONLY = /^Clean Code/;
  const SEARCH_RESULTS = parseSearchBody(searchRefactoring);

  const REFACTORING_FIELDS = {
    title: "Refactoring",
    author: "Martin Fowler, Kent Beck",
    isbn: "9780201485677",
    year: 1999,
    copies: 1,
  };
  const REFACTORING_EXTRAS = {
    publisher: "Addison-Wesley",
    publishDate: "1999",
    pages: 431,
    url: "https://openlibrary.org/books/OL7342547M",
  };

  beforeEach(() => {
    vi.mocked(searchOpenLibrary).mockReset();
    vi.mocked(searchOpenLibrary).mockImplementation(() => Promise.resolve(SEARCH_RESULTS));
  });

  function jsonResponse(body: unknown): Response {
    return new Response(JSON.stringify(body), {
      headers: { "Content-Type": "application/json" },
    });
  }

  function answerWith(body: unknown) {
    return vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(jsonResponse(body)));
  }

  function renderForm(books: readonly Book[] = []) {
    const onSave = vi.fn();
    render(<BookFormDialog books={books} onSave={onSave} onCancel={vi.fn()} />);
    return { onSave };
  }

  function region() {
    return screen.getByRole("region", { name: SEARCH });
  }

  /** The ISBN field's status line, not the search panel's (plan risk 4). */
  function isbnStatus(): HTMLElement {
    const panel = screen.queryByRole("region", { name: SEARCH });
    const found = screen.getAllByRole("status").find((el) => panel?.contains(el) !== true);
    if (found === undefined) {
      throw new Error("no ISBN status line");
    }
    return found;
  }

  async function expectIsbnStatus(text: string) {
    await waitFor(() => {
      expect(isbnStatus()).toHaveTextContent(text);
    });
  }

  let searches = 0;

  /**
   * Opens the panel if needed, types a fresh query, lets the 400 ms pause pass
   * on fake timers, then picks the result whose name matches `name`. Real
   * timers are back on before the pick so the lookup runs as usual.
   */
  async function pick(name: RegExp) {
    vi.useFakeTimers();
    if (screen.queryByRole("region", { name: SEARCH }) === null) {
      fireEvent.click(screen.getByRole("button", { name: SEARCH }));
    }
    searches += 1;
    fireEvent.change(within(region()).getByRole("textbox", { name: "Title or author" }), {
      target: { value: `refactoring ${String(searches)}` },
    });
    await act(async () => {
      vi.advanceTimersByTime(400);
      await Promise.resolve();
    });
    vi.useRealTimers();
    fireEvent.click(within(region()).getByRole("button", { name }));
  }

  it("AS1 the add form offers Search Open Library; the edit form does not", () => {
    renderForm();

    const toggle = screen.getByRole("button", { name: SEARCH });
    expect(toggle.compareDocumentPosition(field("Title")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field("Title")).toHaveFocus();
  });

  it("AS1 the edit form has no Search Open Library", () => {
    const book = SAMPLE_BOOKS[0];
    if (book === undefined) {
      throw new Error("sample books changed");
    }
    render(<BookFormDialog book={book} books={SAMPLE_BOOKS} onSave={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.queryByRole("button", { name: SEARCH })).not.toBeInTheDocument();
  });

  it("AS6 AS13 picking a result fills Title, Author, ISBN-13 and the edition year, keeping the chosen Title and Author", async () => {
    const spy = answerWith(refactoring);
    renderForm();

    await pick(REFACTORING);

    expect(field("Title")).toHaveValue("Refactoring");
    expect(field("Author")).toHaveValue("Martin Fowler, Kent Beck");
    expect(field("ISBN")).toHaveValue("9780201485677");
    expect(field("Title")).toHaveFocus();
    await expectIsbnStatus(LOOKUP_MESSAGES.filled);
    expect(field(YEAR)).toHaveValue("1999");
    expect(field("Title")).toHaveValue("Refactoring");
    expect(field("Author")).toHaveValue("Martin Fowler, Kent Beck");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toBe(lookupUrl("9780201485677"));
  });

  it("AS7 a result with only ISBN-10 fills and looks up the ISBN-10", async () => {
    const spy = answerWith(notFound);
    renderForm();

    await pick(ISBN10_ONLY);

    expect(field("ISBN")).toHaveValue("0132350882");
    await expectIsbnStatus(LOOKUP_MESSAGES.notFound);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toBe(lookupUrl("0132350882"));
  });

  it("AS8 picking never calls onSave; Save passes the filled fields and edition extras", async () => {
    answerWith(refactoring);
    const { onSave } = renderForm();

    await pick(REFACTORING);
    await expectIsbnStatus(LOOKUP_MESSAGES.filled);
    expect(onSave).not.toHaveBeenCalled();

    save();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]).toEqual([REFACTORING_FIELDS, REFACTORING_EXTRAS]);
  });

  it("AS9 AS13 a result with no ISBN fills Title and Author, clears ISBN, shows the notice and sends no lookup", async () => {
    const spy = answerWith(refactoring);
    renderForm();
    type("ISBN", "9780132350884");

    await pick(NO_ISBN);

    expect(field("Title")).toHaveValue("Working Effectively with Legacy Code");
    expect(field("Author")).toHaveValue("Michael C. Feathers");
    expect(field("ISBN")).toHaveValue("");
    expect(isbnStatus()).toHaveTextContent(NOTICE);
    expect(field("ISBN")).toHaveFocus();
    expect(spy).not.toHaveBeenCalled();
  });

  it("AS9 editing the ISBN clears the notice", async () => {
    renderForm();
    await pick(NO_ISBN);

    type("ISBN", "9");

    expect(isbnStatus()).toHaveTextContent(/^$/);
  });

  it("AS9 picking another result clears the notice", async () => {
    answerWith(refactoring);
    renderForm();
    await pick(NO_ISBN);

    await pick(REFACTORING);

    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    await expectIsbnStatus(LOOKUP_MESSAGES.filled);
  });

  it("edge case a pick replaces Title, Author and ISBN and never Copies", async () => {
    answerWith(refactoring);
    renderForm();
    type("Title", "Typed title");
    type("Author", "Typed author");
    type("ISBN", "9780132350884");
    type("Copies", "3");

    await pick(REFACTORING);

    expect(field("Title")).toHaveValue("Refactoring");
    expect(field("Author")).toHaveValue("Martin Fowler, Kent Beck");
    expect(field("ISBN")).toHaveValue("9780201485677");
    expect(field("Copies")).toHaveValue("3");
    await expectIsbnStatus(LOOKUP_MESSAGES.filled);
    expect(field("Copies")).toHaveValue("3");
  });

  it("edge case the chosen Title, Author and ISBN stay when the lookup finds nothing", async () => {
    answerWith(notFound);
    renderForm();

    await pick(REFACTORING);

    await expectIsbnStatus(LOOKUP_MESSAGES.notFound);
    expect(field("Title")).toHaveValue("Refactoring");
    expect(field("Author")).toHaveValue("Martin Fowler, Kent Beck");
    expect(field("ISBN")).toHaveValue("9780201485677");
    expect(field(YEAR)).toHaveValue("");
  });

  it("edge case the chosen values stay when the lookup fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    renderForm();

    await pick(REFACTORING);

    await expectIsbnStatus(LOOKUP_MESSAGES.unreachable);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(field("Title")).toHaveValue("Refactoring");
    expect(field("ISBN")).toHaveValue("9780201485677");
  });

  it("edge case picking while a lookup is in flight never applies the older answer", async () => {
    const releases: ((response: Response) => void)[] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          releases.push(resolve);
        }),
    );
    renderForm();
    await pick(REFACTORING);
    expect(isbnStatus()).toHaveTextContent(LOOKUP_MESSAGES.loading);

    await pick(/^Design Patterns/);

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(spy.mock.calls[1]?.[0]).toBe(lookupUrl("9780201633610"));
    await act(async () => {
      releases[0]?.(jsonResponse(refactoring));
      releases[1]?.(jsonResponse(notFound));
      await Promise.resolve();
    });
    await expectIsbnStatus(LOOKUP_MESSAGES.notFound);
    expect(field("Title")).toHaveValue("Design Patterns");
    expect(field("ISBN")).toHaveValue("9780201633610");
    expect(field(YEAR)).toHaveValue("");
  });

  it("edge case a picked ISBN already in the catalog is blocked on Save", async () => {
    answerWith(refactoring);
    const existing: Book = { id: "b1", ...REFACTORING_FIELDS };
    const { onSave } = renderForm([existing]);

    await pick(REFACTORING);
    await expectIsbnStatus(LOOKUP_MESSAGES.filled);
    save();

    expect(onSave).not.toHaveBeenCalled();
    expect(field("ISBN")).toHaveAccessibleDescription(MESSAGES.isbnDuplicate);
  });

  it("after a failed Save, a pick re-validates Title, Author and ISBN", async () => {
    answerWith(refactoring);
    renderForm();
    save();
    expect(field("Title")).toHaveAttribute("aria-invalid", "true");

    await pick(REFACTORING);

    expect(field("Title")).not.toHaveAttribute("aria-invalid");
    expect(field("Author")).not.toHaveAttribute("aria-invalid");
    expect(field("ISBN")).not.toHaveAttribute("aria-invalid");
    await expectIsbnStatus(LOOKUP_MESSAGES.filled);
  });
});
