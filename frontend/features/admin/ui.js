"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { staffApi } from "@/lib/staff-api";

export const input = "mt-1 min-h-11 w-full rounded-md border border-field bg-white px-3 text-sm";

export function Field({ label, children, className = "" }) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      {children}
    </label>
  );
}

export function ErrorBox({ error }) {
  if (!error) return null;
  const details = Object.entries(error.details ?? {}).filter(([key]) => key !== "non_field_errors");
  return (
    <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
      <p className="font-semibold">{error.message}</p>
      {details.map(([field, messages]) => (
        <p key={field}>
          {field.replace(/_/g, " ")}: {[messages].flat().map(String).join(" ")}
        </p>
      ))}
    </div>
  );
}

/** The signed-in staff member, provided by the admin shell. */
export const StaffContext = createContext(null);
export const useStaff = () => useContext(StaffContext);

/** Load a GET endpoint; `reload` fetches it again after a change. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    staffApi(path).then(
      (data) => current && setState({ data, error: null }),
      (error) => current && setState({ data: null, error }),
    );
    return () => {
      current = false;
    };
  }, [path, version]);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { ...state, reload };
}

/** Run one change at a time and keep its error or success message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState("");
  async function run(action, message = "Saved.") {
    setBusy(true);
    setError(null);
    setDone("");
    try {
      await action();
      setDone(message);
      return true;
    } catch (problem) {
      setError(problem);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, done, run };
}

export function Status({ action }) {
  return (
    <>
      <ErrorBox error={action.error} />
      <p role="status" className="text-sm font-semibold text-green-800">
        {action.done}
      </p>
    </>
  );
}

export function Pager({ data, page, setPage }) {
  if (!data?.previous && !data?.next) return null;
  return (
    <div className="mt-4 flex items-center gap-3 text-sm">
      <Button variant="outline" disabled={!data.previous} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      Page {page}
      <Button variant="outline" disabled={!data.next} onClick={() => setPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}

/** The pop-up form that is open, and the message left behind after it saves. */
export function useDialog() {
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  return {
    editing,
    notice,
    open: (value) => {
      setNotice("");
      setEditing(value);
    },
    close: () => setEditing(null),
    saved: (message = "Saved.") => {
      setNotice(message);
      setEditing(null);
    },
  };
}

export function Notice({ children }) {
  return (
    <p role="status" className="text-sm font-semibold text-green-800">
      {children}
    </p>
  );
}
