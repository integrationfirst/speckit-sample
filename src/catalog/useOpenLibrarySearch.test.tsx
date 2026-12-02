import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchOpenLibrary, type SearchOutcome, type SearchResult } from "./openLibrarySearch";
import { SEARCH_MESSAGES, useOpenLibrarySearch } from "./useOpenLibrarySearch";

vi.mock("./openLibrarySearch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./openLibrarySearch")>()),
  searchOpenLibrary: vi.fn(),
}));

const search = vi.mocked(searchOpenLibrary);

function result(title: string): SearchResult {
  return { key: `key-${title}`, title, author: "" };
}

const REFACTORING = [result("Refactoring"), result("Refactoring Databases")];
const OTHER = [result("Refactoring to Patterns")];

/** Each call to searchOpenLibrary gets a promise the test settles by hand. */
let pending: { resolve: (outcome: SearchOutcome) => void; signal: AbortSignal | undefined }[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  pending = [];
  search.mockReset();
  search.mockImplementation(
    (_query, options) =>
      new Promise<SearchOutcome>((resolve) => {
        pending.push({ resolve, signal: options?.signal });
      }),
  );
});

function setup() {
  return renderHook(() => useOpenLibrarySearch());
}

type Hook = ReturnType<typeof setup>;

function type(hook: Hook, text: string) {
  act(() => {
    hook.result.current.setQuery(text);
  });
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

async function answer(index: number, outcome: SearchOutcome) {
  await act(async () => {
    pending[index]?.resolve(outcome);
    await Promise.resolve();
  });
}

/** Types `text`, waits for the debounce and answers with `outcome`. */
async function searchFor(hook: Hook, text: string, outcome: SearchOutcome) {
  type(hook, text);
  wait(400);
  await answer(pending.length - 1, outcome);
}

describe("useOpenLibrarySearch", () => {
  it("starts idle with no results", () => {
    const hook = setup();

    expect(hook.result.current.status).toBe("idle");
    expect(hook.result.current.results).toEqual([]);
  });

  it.each(["re", "  ab  ", "   ", ""])(
    "AS3 fewer than 3 trimmed characters never sends a search (%j)",
    (text) => {
      const hook = setup();

      type(hook, text);
      wait(1000);

      expect(search).not.toHaveBeenCalled();
      expect(hook.result.current.status).toBe("idle");
    },
  );

  it("AS4 keystrokes within 400 ms send one search for the final text", () => {
    const hook = setup();
    const word = "refactoring";
    for (let i = 1; i <= word.length; i++) {
      type(hook, word.slice(0, i));
      wait(150);
    }
    expect(search).not.toHaveBeenCalled();

    wait(249);
    expect(search).not.toHaveBeenCalled();
    expect(hook.result.current.status).toBe("idle");

    wait(1);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0]?.[0]).toBe("refactoring");
    expect(hook.result.current.status).toBe("searching");
  });

  it("sends the trimmed text", () => {
    const hook = setup();

    type(hook, "  refactoring fowler  ");
    wait(400);

    expect(search.mock.calls[0]?.[0]).toBe("refactoring fowler");
    expect(search.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("shows the results of the search", async () => {
    const hook = setup();

    await searchFor(hook, "refactoring", { kind: "results", results: REFACTORING });

    expect(hook.result.current.status).toBe("results");
    expect(hook.result.current.results).toEqual(REFACTORING);
  });

  it.each(["no-results", "unreachable", "timeout"] as const)(
    "a %s outcome sets the same status with no results",
    async (kind) => {
      const hook = setup();

      await searchFor(hook, "refactoring", { kind });

      expect(hook.result.current.status).toBe(kind);
      expect(hook.result.current.results).toEqual([]);
    },
  );

  it("a cancelled outcome leaves the state unchanged", async () => {
    const hook = setup();

    await searchFor(hook, "refactoring", { kind: "cancelled" });

    expect(hook.result.current.status).toBe("searching");
    expect(hook.result.current.results).toEqual([]);
  });

  it("edge case shortening below 3 characters cancels the pending search", () => {
    const hook = setup();
    type(hook, "refactoring");
    wait(200);

    type(hook, "re");
    wait(1000);

    expect(search).not.toHaveBeenCalled();
    expect(hook.result.current.status).toBe("idle");
  });

  it("edge case shortening below 3 characters aborts the request in flight and clears results", async () => {
    const hook = setup();
    await searchFor(hook, "refa", { kind: "results", results: REFACTORING });
    type(hook, "refactoring");
    wait(400);
    const inFlight = pending[1];

    type(hook, "re");

    expect(inFlight?.signal?.aborted).toBe(true);
    expect(hook.result.current.status).toBe("idle");
    expect(hook.result.current.results).toEqual([]);

    await answer(1, { kind: "results", results: OTHER });
    expect(hook.result.current.status).toBe("idle");
    expect(hook.result.current.results).toEqual([]);
  });

  it("edge case only the latest search's answer is shown", async () => {
    const hook = setup();
    type(hook, "refa");
    wait(400);
    type(hook, "refactoring");
    expect(pending[0]?.signal?.aborted).toBe(true);
    wait(400);

    await answer(1, { kind: "results", results: REFACTORING });
    await answer(0, { kind: "results", results: OTHER });

    expect(search).toHaveBeenCalledTimes(2);
    expect(hook.result.current.results).toEqual(REFACTORING);
  });

  it("edge case sending a new search clears earlier results and message", async () => {
    const hook = setup();
    await searchFor(hook, "refa", { kind: "results", results: REFACTORING });

    type(hook, "refactoring");
    wait(399);
    // Still typing: the earlier results stay.
    expect(hook.result.current.status).toBe("results");
    expect(hook.result.current.results).toEqual(REFACTORING);

    wait(1);
    expect(hook.result.current.status).toBe("searching");
    expect(hook.result.current.results).toEqual([]);
  });

  it("a new search clears an earlier failure message", async () => {
    const hook = setup();
    await searchFor(hook, "refa", { kind: "unreachable" });

    type(hook, "refactoring");
    wait(400);

    expect(hook.result.current.status).toBe("searching");
  });

  it("dismiss() hides results and messages", async () => {
    const hook = setup();
    await searchFor(hook, "refactoring", { kind: "results", results: REFACTORING });

    act(() => {
      hook.result.current.dismiss();
    });

    expect(hook.result.current.status).toBe("idle");
    expect(hook.result.current.results).toEqual([]);
  });

  it("setQuery and dismiss keep their identity across renders", async () => {
    const hook = setup();
    const { setQuery, dismiss } = hook.result.current;

    await searchFor(hook, "refactoring", { kind: "results", results: REFACTORING });

    expect(hook.result.current.setQuery).toBe(setQuery);
    expect(hook.result.current.dismiss).toBe(dismiss);
  });

  it("unmount clears the pending timer", () => {
    const hook = setup();
    type(hook, "refactoring");

    hook.unmount();
    vi.advanceTimersByTime(1000);

    expect(search).not.toHaveBeenCalled();
  });

  it("unmount aborts the request in flight", () => {
    const hook = setup();
    type(hook, "refactoring");
    wait(400);

    hook.unmount();

    expect(pending[0]?.signal?.aborted).toBe(true);
  });
});

describe("SEARCH_MESSAGES (data-model.md Status line text)", () => {
  it("AS5 counts results", () => {
    expect(SEARCH_MESSAGES.count(1)).toBe("1 result");
    expect(SEARCH_MESSAGES.count(2)).toBe("2 results");
    expect(SEARCH_MESSAGES.count(10)).toBe("10 results");
  });

  it("has the three failure messages", () => {
    expect(SEARCH_MESSAGES.noResults).toBe("No books found on Open Library");
    expect(SEARCH_MESSAGES.unreachable).toBe("Couldn't reach Open Library.");
    expect(SEARCH_MESSAGES.timeout).toBe("Open Library is taking too long to answer.");
  });
});
