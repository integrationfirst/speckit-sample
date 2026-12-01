import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Book } from "../../catalog/types";
import { ConfirmRemoveDialog } from "./ConfirmRemoveDialog";

const BOOK: Book = {
  id: "b1",
  title: "Clean Code",
  author: "Robert C. Martin",
  isbn: "978-0-13-235088-4",
  year: 2008,
  copies: 3,
};

function renderDialog() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmRemoveDialog book={BOOK} onConfirm={onConfirm} onCancel={onCancel} />,
  );
  return { onConfirm, onCancel };
}

describe("ConfirmRemoveDialog", () => {
  it("US5-AS1 names the book and moves focus to Cancel", () => {
    renderDialog();

    const dialog = screen.getByRole("dialog", { name: "Remove book?" });
    expect(dialog).toHaveTextContent(
      "Remove “Clean Code” by Robert C. Martin from the catalog?",
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("US5-AS2 confirms with the Remove button", () => {
    const { onConfirm, onCancel } = renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("US5-AS3 cancels with the Cancel button", () => {
    const { onConfirm, onCancel } = renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("US5-AS3 cancels with Escape (the dialog cancel event)", () => {
    const { onCancel } = renderDialog();

    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
