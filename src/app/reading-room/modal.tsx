"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

export function Modal({ children, onClose, busy, labelledBy = "editor-heading" }: {
  children: ReactNode;
  onClose: () => void;
  busy: boolean;
  labelledBy?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // Close before the dialog is removed so the browser can restore focus.
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby={labelledBy} onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      {children}
    </dialog>
  );
}
