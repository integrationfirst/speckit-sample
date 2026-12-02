import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import cleanCode from "../../tests/fixtures/open-library/clean-code.json";
import fullDetails from "../../tests/fixtures/open-library/full-details.json";
import { toOpenLibraryDetails, type LookupDetails } from "./openLibrary";
import { LOOKUP_MESSAGES, useIsbnLookup } from "./useIsbnLookup";

const CLEAN_CODE: LookupDetails = {
  title: "Clean Code",
  author: "Robert C. Martin",
  year: "2008",
};

/** Whatever the parser yields for clean-code.json; its exact values are pinned in openLibrary.test.ts. */
const CLEAN_CODE_EXTRAS = toOpenLibraryDetails(cleanCode["ISBN:9780132350884"]);

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  });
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
    resolve: (response: Response) => {
      release(response);
    },
    signal: () => spy.mock.calls[0]?.[1]?.signal,
  };
}

describe("useIsbnLookup", () => {
  it("exposes the four messages from the module contract", () => {
    expect(LOOKUP_MESSAGES).toEqual({
      loading: "Looking up…",
      filled: "Details filled in from Open Library",
      notFound:
        "No book found for this ISBN on Open Library. You can enter the details yourself.",
      unreachable: "Couldn't reach Open Library.",
    });
  });

  it("AS1 goes idle → loading → filled and calls onFound once with the details", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(cleanCode));
    const onFound = vi.fn();
    const { result } = renderHook(() => useIsbnLookup());
    expect(result.current.status).toBe("idle");

    act(() => {
      result.current.start("9780132350884", onFound);
    });
    expect(result.current.status).toBe("loading");

    await waitFor(() => {
      expect(result.current.status).toBe("filled");
    });
    expect(onFound).toHaveBeenCalledTimes(1);
    expect(onFound).toHaveBeenCalledWith(CLEAN_CODE, CLEAN_CODE_EXTRAS);
  });

  it("AS1 onFound receives openLibrary as its second argument", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(fullDetails));
    const onFound = vi.fn();
    const { result } = renderHook(() => useIsbnLookup());

    act(() => {
      result.current.start("9780132350884", onFound);
    });

    await waitFor(() => {
      expect(result.current.status).toBe("filled");
    });
    expect(onFound).toHaveBeenCalledTimes(1);
    expect(onFound).toHaveBeenCalledWith(CLEAN_CODE, {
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
    });
  });

  it("AS5 goes loading → not-found without calling onFound", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({}));
    const onFound = vi.fn();
    const { result } = renderHook(() => useIsbnLookup());

    act(() => {
      result.current.start("9780132350884", onFound);
    });

    await waitFor(() => {
      expect(result.current.status).toBe("not-found");
    });
    expect(onFound).not.toHaveBeenCalled();
  });

  it("AS6 goes loading → unreachable when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const onFound = vi.fn();
    const { result } = renderHook(() => useIsbnLookup());

    act(() => {
      result.current.start("9780132350884", onFound);
    });

    await waitFor(() => {
      expect(result.current.status).toBe("unreachable");
    });
    expect(onFound).not.toHaveBeenCalled();
  });

  it("edge case Repeated presses: start() while loading makes no second request", async () => {
    const pending = deferredFetch();
    const { result } = renderHook(() => useIsbnLookup());

    act(() => {
      result.current.start("9780132350884", vi.fn());
    });
    act(() => {
      result.current.start("9780132350884", vi.fn());
    });

    expect(pending.spy).toHaveBeenCalledTimes(1);
    pending.resolve(jsonResponse(cleanCode));
    await waitFor(() => {
      expect(result.current.status).toBe("filled");
    });
  });

  it.each([
    ["filled", () => jsonResponse(cleanCode)],
    ["not-found", () => jsonResponse({})],
  ] as const)(
    "edge case Previous message: start() from %s returns to loading",
    async (from, answer) => {
      const spy = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
        Promise.resolve(answer()),
      );
      const { result } = renderHook(() => useIsbnLookup());
      act(() => {
        result.current.start("9780132350884", vi.fn());
      });
      await waitFor(() => {
        expect(result.current.status).toBe(from);
      });

      spy.mockImplementation(() => new Promise<Response>(() => undefined));
      act(() => {
        result.current.start("9780132350884", vi.fn());
      });

      expect(result.current.status).toBe("loading");
    },
  );

  it("AS8 a second start() after unreachable that succeeds ends in filled", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse(cleanCode));
    const onFound = vi.fn();
    const { result } = renderHook(() => useIsbnLookup());

    act(() => {
      result.current.start("9780132350884", onFound);
    });
    await waitFor(() => {
      expect(result.current.status).toBe("unreachable");
    });

    act(() => {
      result.current.start("9780132350884", onFound);
    });
    expect(result.current.status).toBe("loading");

    await waitFor(() => {
      expect(result.current.status).toBe("filled");
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(onFound).toHaveBeenCalledWith(CLEAN_CODE, CLEAN_CODE_EXTRAS);
  });

  it("FR-013 cancel() while loading aborts, returns to idle and never calls onFound", async () => {
    const pending = deferredFetch();
    const onFound = vi.fn();
    const { result } = renderHook(() => useIsbnLookup());
    act(() => {
      result.current.start("9780132350884", onFound);
    });

    act(() => {
      result.current.cancel();
    });

    expect(pending.signal()?.aborted).toBe(true);
    expect(result.current.status).toBe("idle");
    pending.resolve(jsonResponse(cleanCode));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe("idle");
    expect(onFound).not.toHaveBeenCalled();
  });

  it("cancel() after a result returns to idle", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({}));
    const { result } = renderHook(() => useIsbnLookup());
    act(() => {
      result.current.start("9780132350884", vi.fn());
    });
    await waitFor(() => {
      expect(result.current.status).toBe("not-found");
    });

    act(() => {
      result.current.cancel();
    });

    expect(result.current.status).toBe("idle");
  });

  it("FR-013 unmount while loading aborts the request", () => {
    const pending = deferredFetch();
    const onFound = vi.fn();
    const { result, unmount } = renderHook(() => useIsbnLookup());
    act(() => {
      result.current.start("9780132350884", onFound);
    });

    unmount();

    expect(pending.signal()?.aborted).toBe(true);
    expect(onFound).not.toHaveBeenCalled();
  });
});
