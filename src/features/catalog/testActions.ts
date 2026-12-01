import { vi } from "vitest";
import type { BookItemActions } from "./BookListItem";

/** Spy implementations of the per-book actions, for component tests. */
export function noopActions() {
  return {
    onEdit: vi.fn<BookItemActions["onEdit"]>(),
    onRemove: vi.fn<BookItemActions["onRemove"]>(),
    buttonRef: vi.fn<BookItemActions["buttonRef"]>(),
  } satisfies BookItemActions;
}
