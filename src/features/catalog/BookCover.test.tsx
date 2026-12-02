import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { coverUrl } from "../../catalog/openLibrary";
import { BookCover } from "./BookCover";

function placeholder(container: HTMLElement): Element | null {
  return container.querySelector('[aria-hidden="true"]');
}

describe("BookCover", () => {
  it("AS2 small: an image with the S url, alt text, 48 × 72 and lazy loading", () => {
    render(<BookCover coverId={123} title="Clean Code" size="small" />);

    const img = screen.getByRole("img", { name: "Cover of Clean Code" });
    expect(img).toHaveAttribute("src", coverUrl(123, "S"));
    expect(img).toHaveAttribute("width", "48");
    expect(img).toHaveAttribute("height", "72");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("AS3 medium: an image with the M url, 128 × 192", () => {
    render(<BookCover coverId={123} title="Clean Code" size="medium" />);

    const img = screen.getByRole("img", { name: "Cover of Clean Code" });
    expect(img).toHaveAttribute("src", coverUrl(123, "M"));
    expect(img).toHaveAttribute("width", "128");
    expect(img).toHaveAttribute("height", "192");
  });

  it.each(["small", "medium"] as const)(
    "AS5 %s with no coverId: no image, only an aria-hidden placeholder",
    (size) => {
      const { container } = render(
        <BookCover coverId={undefined} title="Clean Code" size={size} />,
      );

      expect(container.querySelector("img")).toBeNull();
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(placeholder(container)).not.toBeNull();
    },
  );

  it("AS6 an image error swaps to the placeholder and removes the image", () => {
    const { container } = render(
      <BookCover coverId={123} title="Clean Code" size="small" />,
    );
    expect(placeholder(container)).toBeNull();

    fireEvent.error(screen.getByRole("img", { name: "Cover of Clean Code" }));

    expect(container.querySelector("img")).toBeNull();
    expect(placeholder(container)).not.toBeNull();
  });

  it("shows an image again when the coverId changes after an error", () => {
    const { container, rerender } = render(
      <BookCover coverId={123} title="Clean Code" size="small" />,
    );
    fireEvent.error(screen.getByRole("img"));

    rerender(<BookCover coverId={456} title="Clean Code" size="small" />);

    expect(screen.getByRole("img", { name: "Cover of Clean Code" })).toHaveAttribute(
      "src",
      coverUrl(456, "S"),
    );
    expect(placeholder(container)).toBeNull();
  });

  describe("decorative (005 research R-09)", () => {
    it("renders the image with an empty alt and the same S url", () => {
      const { container } = render(
        <BookCover coverId={123} title="Refactoring" size="small" decorative />,
      );

      const img = container.querySelector("img");
      expect(img).not.toBeNull();
      expect(img).toHaveAttribute("alt", "");
      expect(img).toHaveAttribute("src", coverUrl(123, "S"));
      expect(img).toHaveAttribute("loading", "lazy");
      expect(screen.queryByRole("img", { name: /Cover of/ })).not.toBeInTheDocument();
    });

    it("edge case Cover fails to load: an error swaps to the aria-hidden placeholder", () => {
      const { container } = render(
        <BookCover coverId={123} title="Refactoring" size="small" decorative />,
      );
      const img = container.querySelector("img");
      if (img === null) {
        throw new Error("no image");
      }

      fireEvent.error(img);

      expect(container.querySelector("img")).toBeNull();
      expect(placeholder(container)).not.toBeNull();
    });

    it("without decorative the alt text is unchanged", () => {
      render(<BookCover coverId={123} title="Refactoring" size="small" decorative={false} />);

      expect(screen.getByRole("img", { name: "Cover of Refactoring" })).toBeInTheDocument();
    });
  });
});
