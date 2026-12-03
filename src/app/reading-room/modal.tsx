"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function Modal({ children, onClose, busy }: { children: ReactNode; onClose: () => void; busy: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="editor-heading" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      {children}
    </dialog>
  );
}
