"use client";

import { X } from "lucide-react";
import { useId, useLayoutEffect, useRef } from "react";

import { Button } from "./Button";

/**
 * A modal pop-up holding one form. Mount it to open it; `onClose` asks the parent
 * to unmount it. Typed changes are not thrown away without asking, and it stays
 * open while saving.
 */
export function FormDialog({ title, onClose, onSubmit, busy = false, submitLabel = "Save", footer, wide = false, children }) {
  const dialog = useRef(null);
  const dirty = useRef(false);
  const heading = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    // showModal focuses the close button; the first field is where typing starts.
    element.querySelector("[data-body] :is(input:not([type=hidden]), select, textarea):not(:disabled)")?.focus();
    // Closed while still on the page, so focus goes back to the button that opened it.
    // This also covers a route being hidden while the dialog is open.
    return () => element.close();
  }, []);

  const mayLeave = () => !busy && (!dirty.current || window.confirm("Discard your changes?"));
  const dismiss = () => mayLeave() && dialog.current.close();

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      // Escape is handled here: a browser may not let "cancel" be refused twice running.
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
        event.preventDefault();
        dismiss();
      }}
      // The phone's back gesture arrives as "cancel". A file picker's own one bubbles
      // up here too and must be ignored.
      onCancel={(event) => event.target === event.currentTarget && !mayLeave() && event.preventDefault()}
      // Ignored if it is open again: React re-runs effects in development.
      onClose={(event) => event.target === event.currentTarget && !event.currentTarget.open && onClose()}
      // Following a link closes the dialog, after the same question. Captured, so a
      // refusal stops the link before the router sees it.
      onClickCapture={(event) => {
        if (!event.target.closest("a[href]")) return;
        if (mayLeave()) return dialog.current.close();
        event.preventDefault();
        event.stopPropagation();
      }}
      className={`m-auto max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] rounded-xl bg-white p-0 text-ink shadow-xl open:flex open:flex-col ${wide ? "max-w-3xl" : "max-w-xl"}`}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(event);
        }}
        onChange={() => (dirty.current = true)}
        aria-busy={busy}
        className="flex min-h-0 flex-col"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-4 sm:pl-6">
          <h2 id={heading} className="min-w-0 text-lg font-semibold break-words">
            {title}
          </h2>
          <button type="button" onClick={dismiss} aria-label="Close" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-soft">
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        {/* Removing a row is a change too, though no field reports it. */}
        <div data-body="" onClick={(event) => event.target.closest("button") && (dirty.current = true)} className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {children}
        </div>
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-4 py-3 sm:px-6">
          {footer && <div className="w-full">{footer}</div>}
          <Button variant="outline" onClick={dismiss} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : submitLabel}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
