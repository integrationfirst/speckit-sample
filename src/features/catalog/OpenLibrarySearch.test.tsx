import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  searchOpenLibrary,
  type SearchOutcome,
  type SearchResult,
} from "../../catalog/openLibrarySearch";
import { OpenLibrarySearch } from "./OpenLibrarySearch";

vi.mock("../../catalog/openLibrarySearch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../catalog/openLibrarySearch")>()),
  searchOpenLibrary: vi.fn(),
}));

const search = vi.mocked(searchOpenLibrary);

const TEN: SearchResult[] = Array.from({ length: 10 }, (_, i) => ({
  key: `/works/OL${String(i + 1)}W`,
  title: `Book ${String(i)}`,
  author: "Kent Beck",
}));

let outcome: SearchOutcome = { kind: "results", results: TEN };

beforeEach(() => {
  vi.useFakeTimers();
  outcome = { kind: "results", results: TEN };
  search.mockReset();
  search.mockImplementation(() => Promise.resolve(outcome));
});

function renderSearch() {
  const onPick = vi.fn<(result: SearchResult) => void>();
  const onSubmit = vi.fn((event: { preventDefault: () => void }) => {
    event.preventDefault();
  });
  render(
    <form onSubmit={onSubmit}>
      <OpenLibrarySearch onPick={onPick} />
    </form>,
  );
  return { onPick, onSubmit };
}

function toggle() {
  return screen.getByRole("button", { name: "Search Open Library" });
}

function open() {
  fireEvent.click(toggle());
}

function panel() {
  return screen.getByRole("region", { name: "Search Open Library" });
}

function input() {
  return within(panel()).getByRole("textbox", { name: "Title or author" });
}

function status() {
  return within(panel()).getByRole("status");
}

/** Types and lets the debounce fire and the (mocked) answer arrive. */
async function typeAndWait(text: string) {
  fireEvent.change(input(), { target: { value: text } });
  await act(async () => {
    vi.advanceTimersByTime(400);
    await Promise.resolve();
  });
}

describe("OpenLibrarySearch", () => {
  it('AS1 the Search Open Library button opens a "Title or author" field with focus and aria-expanded', () => {
    renderSearch();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).not.toHaveAttribute("aria-controls");
    expect(screen.queryByRole("region", { name: "Search Open Library" })).not.toBeInTheDocument();

    open();

    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(toggle()).toHaveAttribute("aria-controls", panel().id);
    expect(panel().id).not.toBe("");
    expect(input()).toHaveFocus();
    expect(input()).toHaveAttribute("type", "text");
    expect(input()).toHaveAttribute("enterkeyhint", "search");
    expect(input()).toHaveAttribute("autocomplete", "off");
    expect(toggle()).toHaveAttribute("type", "button");
  });

  it("closing the panel cancels a pending search and reopening starts empty", async () => {
    renderSearch();
    open();
    await typeAndWait("refactoring");
    expect(status()).toHaveTextContent("10 results");
    fireEvent.change(input(), { target: { value: "refactoring fowler" } });

    open(); // close
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "Search Open Library" })).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(search).toHaveBeenCalledTimes(1);

    open(); // reopen
    expect(input()).toHaveValue("");
    expect(status()).toHaveTextContent(/^$/);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it('AS5 the status line reads "10 results" / "1 result"', async () => {
    renderSearch();
    open();

    await typeAndWait("refactoring");
    expect(status()).toHaveTextContent(/^10 results$/);
    expect(within(panel()).getAllByRole("button")).toHaveLength(10);

    outcome = { kind: "results", results: TEN.slice(0, 1) };
    await typeAndWait("refactoring fowler");
    expect(status()).toHaveTextContent(/^1 result$/);
  });

  it.each<["no-results" | "unreachable" | "timeout", string]>([
    ["no-results", "No books found on Open Library"],
    ["unreachable", "Couldn't reach Open Library."],
    ["timeout", "Open Library is taking too long to answer."],
  ])("AS10 AS11 AS12 a %s answer shows %j", async (kind, text) => {
    outcome = { kind };
    renderSearch();
    open();

    await typeAndWait("refactoring");

    expect(status()).toHaveTextContent(text);
    expect(screen.queryByRole("list", { name: "Open Library results" })).not.toBeInTheDocument();
  });

  it("the status line is empty while idle and while searching", () => {
    search.mockImplementation(() => new Promise<SearchOutcome>(() => undefined));
    renderSearch();
    open();
    expect(status()).toHaveTextContent(/^$/);

    fireEvent.change(input(), { target: { value: "refactoring" } });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(search).toHaveBeenCalledTimes(1);
    expect(status()).toHaveTextContent(/^$/);
  });

  it("AS13 Enter in the search field does not submit the form", () => {
    const { onSubmit } = renderSearch();
    open();

    const notPrevented = fireEvent.keyDown(input(), { key: "Enter" });

    expect(notPrevented).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("picking a result calls onPick, removes the list, empties the status and keeps the query", async () => {
    const { onPick } = renderSearch();
    open();
    await typeAndWait("refactoring");

    fireEvent.click(within(panel()).getByRole("button", { name: /^Book 3/ }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith(TEN[3]);
    expect(screen.queryByRole("list", { name: "Open Library results" })).not.toBeInTheDocument();
    expect(status()).toHaveTextContent(/^$/);
    expect(input()).toHaveValue("refactoring");
  });
});
