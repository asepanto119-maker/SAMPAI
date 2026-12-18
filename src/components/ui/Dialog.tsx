"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./Button";

/** Dialog native: fokus terkunci di dalam, Esc menutup, fokus kembali ke pemicu. */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      returnTo.current = document.activeElement as HTMLElement | null;
      d.showModal();
    } else if (!open && d.open) {
      d.close();
      returnTo.current?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="dialog-title"
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-3xl" : "max-w-lg"} rounded-xl border border-border bg-surface p-0 text-on-surface shadow-[0_12px_40px_rgb(11_29_81/0.25)]`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-2">
        <h2 id="dialog-title" className="text-headline-md">
          {title}
        </h2>
        <IconButton icon="close" label="Tutup" onClick={onClose} />
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{open && children}</div>
    </dialog>
  );
}
