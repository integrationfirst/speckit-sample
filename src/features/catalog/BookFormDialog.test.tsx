import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SAMPLE_BOOKS } from "../../catalog/sampleBooks";
import { MESSAGES } from "../../catalog/validation";
import { BookFormDialog } from "./BookFormDialog";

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
