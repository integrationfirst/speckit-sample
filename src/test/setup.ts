import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// jsdom implements <dialog> but not showModal()/close() (research R-04).
// This minimal polyfill toggles the `open` attribute so components can be
// tested; real modal behaviour (inert background, Escape) is covered by
// Playwright.
const dialogProto = HTMLDialogElement.prototype as Partial<
  Pick<HTMLDialogElement, "showModal" | "close">
> &
  HTMLDialogElement;

if (typeof dialogProto.showModal !== "function") {
  dialogProto.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
}

if (typeof dialogProto.close !== "function") {
  dialogProto.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) {
      return;
    }
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

// No test may reach the real network (research R-10, FR-015): a test that
// forgets to stub `fetch` fails loudly instead of calling Open Library.
beforeEach(() => {
  globalThis.fetch = () => Promise.reject(new Error("Unexpected network call"));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
