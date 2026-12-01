import { useRef } from "react";
import type { Book } from "../../catalog/types";
import { buttonStyles } from "./buttonStyles";
import { Modal } from "./Modal";

interface ConfirmRemoveDialogProps {
  book: Book;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before removing a book; Cancel is focused as the safe default. */
export function ConfirmRemoveDialog({
  book,
  onConfirm,
  onCancel,
}: ConfirmRemoveDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <Modal title="Remove book?" onCancel={onCancel} initialFocusRef={cancelRef}>
      <p className="mt-3 break-words text-slate-700">
        Remove “{book.title}” by {book.author} from the catalog?
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          ref={cancelRef}
          type="button"
          className={buttonStyles.secondary}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button type="button" className={buttonStyles.danger} onClick={onConfirm}>
          Remove
        </button>
      </div>
    </Modal>
  );
}
