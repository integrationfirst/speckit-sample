import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LOOKUP_MESSAGES, type LookupStatus } from "../../catalog/useIsbnLookup";
import { IsbnLookupButton, IsbnLookupStatus } from "./IsbnLookup";

// @testing-library/user-event is not a dependency (research R-11). Keyboard
// activation of a native <button> is browser behaviour; it is asserted here
// through the element type and exercised for real in the AS13 e2e test.

function lookupButton() {
  return screen.getByRole("button", { name: "Look up on Open Library" });
}

describe("IsbnLookupButton", () => {
  it("renders a native type=button named Look up on Open Library that calls onLookup", () => {
    const onLookup = vi.fn();
    render(<IsbnLookupButton loading={false} onLookup={onLookup} />);

    const button = lookupButton();
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
    expect(button).not.toHaveAttribute("aria-disabled");

    fireEvent.click(button);

    expect(onLookup).toHaveBeenCalledTimes(1);
  });

  it("AS13 R-08 while loading is aria-disabled, not disabled, keeps focus and ignores presses", () => {
    const onLookup = vi.fn();
    render(<IsbnLookupButton loading onLookup={onLookup} />);
    const button = lookupButton();
    button.focus();

    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("disabled");
    expect(button).toHaveFocus();
    expect(onLookup).not.toHaveBeenCalled();
  });

  it("forwards its ref to the button", () => {
    const ref = { current: null as HTMLButtonElement | null };
    render(<IsbnLookupButton loading={false} onLookup={vi.fn()} ref={ref} />);

    expect(ref.current).toBe(lookupButton());
  });
});

describe("IsbnLookupStatus", () => {
  it.each<[LookupStatus, string]>([
    ["idle", ""],
    ["loading", LOOKUP_MESSAGES.loading],
    ["filled", LOOKUP_MESSAGES.filled],
    ["not-found", LOOKUP_MESSAGES.notFound],
    ["unreachable", LOOKUP_MESSAGES.unreachable],
  ])("always renders one status region; %s shows %j", (status, text) => {
    render(<IsbnLookupStatus status={status} onRetry={vi.fn()} />);

    const regions = screen.getAllByRole("status");
    expect(regions).toHaveLength(1);
    expect(regions[0]).toHaveTextContent(text === "" ? /^$/ : text);
  });

  it.each<LookupStatus>(["idle", "loading", "filled", "not-found"])(
    "shows no Try again for %s",
    (status) => {
      render(<IsbnLookupStatus status={status} onRetry={vi.fn()} />);

      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    },
  );

  it("AS6 AS13 shows Try again for unreachable, outside the status region, calling onRetry", () => {
    const onRetry = vi.fn();
    render(<IsbnLookupStatus status="unreachable" onRetry={onRetry} />);
    const region = screen.getByRole("status");
    const retry = screen.getByRole("button", { name: "Try again" });

    expect(retry.tagName).toBe("BUTTON");
    expect(retry).toHaveAttribute("type", "button");
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();

    fireEvent.click(retry);

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  const NOTICE = "This book has no ISBN on Open Library. Enter the ISBN by hand.";

  it("AS9 IsbnLookupStatus shows the notice while idle", () => {
    render(<IsbnLookupStatus status="idle" onRetry={vi.fn()} notice={NOTICE} />);

    const regions = screen.getAllByRole("status");
    expect(regions).toHaveLength(1);
    expect(regions[0]).toHaveTextContent(NOTICE);
  });

  it.each<[LookupStatus, string]>([
    ["loading", LOOKUP_MESSAGES.loading],
    ["filled", LOOKUP_MESSAGES.filled],
    ["unreachable", LOOKUP_MESSAGES.unreachable],
  ])("a %s lookup shows its own text instead of the notice", (status, text) => {
    render(<IsbnLookupStatus status={status} onRetry={vi.fn()} notice={NOTICE} />);

    expect(screen.getByRole("status")).toHaveTextContent(text);
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });

  it("without a notice the idle status stays empty", () => {
    render(<IsbnLookupStatus status="idle" onRetry={vi.fn()} notice={undefined} />);

    expect(screen.getByRole("status")).toHaveTextContent(/^$/);
  });
});
