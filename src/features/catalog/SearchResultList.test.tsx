import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { coverUrl } from "../../catalog/openLibrary";
import type { SearchResult } from "../../catalog/openLibrarySearch";
import { SearchResultList } from "./SearchResultList";

const REFACTORING: SearchResult = {
  key: "/works/OL3424926W",
  title: "Refactoring",
  author: "Martin Fowler, Kent Beck",
  firstPublishYear: 1999,
  isbn: "9780201485677",
  coverId: 8091016,
};
const NO_AUTHOR: SearchResult = { key: "result-1", title: "Anonymous Notes", author: "", firstPublishYear: 1999 };
const NO_YEAR: SearchResult = { key: "/works/OL2W", title: "Domain-Driven Design", author: "Eric Evans" };

function renderList(results: readonly SearchResult[] = [REFACTORING, NO_AUTHOR, NO_YEAR]) {
  const onPick = vi.fn<(result: SearchResult) => void>();
  const view = render(<SearchResultList results={results} onPick={onPick} />);
  return { onPick, ...view };
}

describe("SearchResultList", () => {
  it("AS2 each result is a button showing cover, title, authors and year", () => {
    renderList();

    const list = screen.getByRole("list", { name: "Open Library results" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    for (const item of items) {
      const buttons = within(item).getAllByRole("button");
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).toHaveAttribute("type", "button");
    }
    const button = within(list).getByRole("button", { name: /^Refactoring/ });
    expect(button).toHaveAccessibleName(
      "Refactoring Martin Fowler, Kent Beck First published 1999",
    );
    const img = button.querySelector("img");
    expect(img).toHaveAttribute("src", coverUrl(8091016, "S"));
    expect(img).toHaveAttribute("alt", "");
  });

  it("edge case Missing result fields: the author and year lines are left out", () => {
    renderList();

    expect(screen.getByRole("button", { name: /^Anonymous Notes/ })).toHaveAccessibleName(
      "Anonymous Notes First published 1999",
    );
    expect(screen.getByRole("button", { name: /^Domain-Driven Design/ })).toHaveAccessibleName(
      "Domain-Driven Design Eric Evans",
    );
  });

  it("covers are decorative: no image with a name inside the buttons", () => {
    renderList();

    for (const button of screen.getAllByRole("button")) {
      expect(within(button).queryByRole("img")).not.toBeInTheDocument();
    }
  });

  it("a result without a cover shows the aria-hidden placeholder", () => {
    renderList();

    const button = screen.getByRole("button", { name: /^Anonymous Notes/ });
    expect(button.querySelector("img")).toBeNull();
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("edge case a failing cover shows the placeholder", () => {
    renderList();
    const button = screen.getByRole("button", { name: /^Refactoring/ });
    const img = button.querySelector("img");
    if (img === null) {
      throw new Error("no cover image");
    }

    fireEvent.error(img);

    expect(button.querySelector("img")).toBeNull();
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("clicking a result calls onPick with that result once", () => {
    const { onPick } = renderList();

    fireEvent.click(screen.getByRole("button", { name: /^Domain-Driven Design/ }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith(NO_YEAR);
  });
});
