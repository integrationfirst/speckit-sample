import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";

interface ModalProps {
  title: string;
  onCancel: () => void;
  /** Element that receives focus when the dialog opens. */
  initialFocusRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** Native modal <dialog>: focus containment, inert page and Escape-to-cancel (research R-04). */
export function Modal({ title, onCancel, initialFocusRef, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    initialFocusRef.current?.focus();
    return () => {
      dialog.close();
    };
  }, [initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <div className="p-4 sm:p-6">
        <h2 id={titleId} className="text-xl font-semibold break-words">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
