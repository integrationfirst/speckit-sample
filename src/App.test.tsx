import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App", () => {
  it("US1-AS1 shows the library app name in the banner", () => {
    render(<App />);

    expect(
      within(screen.getByRole("banner")).getByText("Library Catalog"),
    ).toBeInTheDocument();
  });

  it("US1-AS1 shows the book catalog in main with exactly one level-1 heading", () => {
    render(<App />);
    const main = screen.getByRole("main");

    expect(
      within(main).getByRole("heading", { level: 1, name: "Book catalog" }),
    ).toBeInTheDocument();
    expect(within(main).getByRole("region", { name: /^Books/ })).toBeInTheDocument();
  });

  it("US1-AS1 keeps the footer", () => {
    render(<App />);

    expect(screen.getByRole("contentinfo")).toHaveTextContent("© Library Catalog");
  });

  it("has exactly one level-1 heading on the whole page", () => {
    render(<App />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
