"use client";

import { Search, X } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/Button";

export function SearchDialog() {
  const dialog = useRef(null);
  const input = useRef(null);

  function open() {
    dialog.current.showModal();
    input.current.focus();
  }

  return (
    <>
      <button type="button" aria-label="Search" aria-haspopup="dialog" onClick={open} className="grid size-11 place-items-center">
        <Search aria-hidden="true" className="size-5" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="search-title"
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
        className="drop-in m-0 w-full max-w-none bg-white p-0 text-ink"
      >
        <div className="shell py-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="search-title" className="font-semibold">
              Search the store
            </h2>
            <button type="button" aria-label="Close search" onClick={() => dialog.current.close()} className="grid size-11 place-items-center">
              <X aria-hidden="true" />
            </button>
          </div>
          <form action="/search" role="search" className="flex gap-2">
            <label htmlFor="site-search" className="sr-only">
              Product, model or brand
            </label>
            <input
              ref={input}
              id="site-search"
              type="search"
              name="q"
              required
              maxLength={100}
              placeholder="Product, model or brand"
              className="min-h-11 min-w-0 flex-1 rounded-md border border-field px-3"
            />
            <Button type="submit">Search</Button>
          </form>
        </div>
      </dialog>
    </>
  );
}
