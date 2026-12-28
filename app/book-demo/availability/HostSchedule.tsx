"use client";

import { useEffect, useRef, useState } from "react";

type Slot = { slot: string; state: "open" | "blocked" | "booked" | "busy" };
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", dateStyle: "full" });
const time = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", timeStyle: "short" });
const styles = {
  open: "border-teal-300 bg-teal-50 text-teal-800 hover:border-teal-700",
  blocked: "border-slate-300 bg-white text-slate-600 hover:border-slate-700",
  booked: "border-navy-900 bg-navy-900 text-white",
  busy: "border-slate-200 bg-slate-100 text-slate-500",
};

export function HostSchedule() {
  const key = useRef("");
  const keyField = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [schedule, setSchedule] = useState<Slot[] | null>(null);
  const [selection, setSelection] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function lock() {
    pending.current?.abort();
    pending.current = null;
    key.current = "";
    setSchedule(null);
    setSelection("");
    setMessage("");
    setBusy(false);
  }

  useEffect(() => {
    window.addEventListener("pagehide", lock);
    return () => {
      window.removeEventListener("pagehide", lock);
      pending.current?.abort();
      key.current = "";
    };
  }, []);

  async function update(action: "list" | "block" | "open", slots?: string[]) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    let unlocked = schedule !== null;
    setBusy(true);
    setMessage(action === "list" ? "Loading schedule…" : "Saving…");
    try {
      const response = await fetch("/api/demo-availability/", {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key.current },
        body: JSON.stringify({ action, slots }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) lock();
        setMessage(response.status === 409
          ? "A booking has changed. Refresh the schedule before trying again."
          : data.error || "Could not update the schedule. Try again.");
        return;
      }
      if (!Array.isArray(data.schedule)) throw new Error("Invalid schedule");
      unlocked = true;
      setSchedule(data.schedule);
      setMessage(action === "list" ? "Schedule updated." : "Availability saved.");
    } catch {
      if (!controller.signal.aborted) setMessage("Could not confirm the schedule. Reload it to check the current times.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
        if (!unlocked) key.current = "";
      }
    }
  }

  const days = new Map<string, Slot[]>();
  for (const item of schedule ?? []) {
    const date = day.format(new Date(item.slot));
    if (!days.has(date)) days.set(date, []);
    days.get(date)?.push(item);
  }
  const dates = Array.from(days.keys());
  const date = days.has(selection) ? selection : dates[0];
  const items = days.get(date) ?? [];
  const open = items.filter((item) => item.state === "open");
  const blocked = items.filter((item) => item.state === "blocked");

  return (
    <div className="card mt-6 bg-white p-5 sm:p-8">
      {!schedule ? (
        <form autoComplete="off" onSubmit={(event) => {
          event.preventDefault();
          const input = keyField.current;
          if (!input || pending.current) return;
          key.current = input.value.trim();
          input.value = "";
          void update("list");
        }}>
          <label className="font-semibold text-navy-900" htmlFor="host-key">Private booking key</label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input ref={keyField} id="host-key" type="password" autoComplete="off" required disabled={busy}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-3 focus-visible:outline-teal-700" />
            <button disabled={busy} className="btn-navy">Unlock schedule</button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <label className="font-semibold text-navy-900" htmlFor="host-day">Demo date</label>
            <div className="flex gap-4 text-sm font-semibold text-teal-700">
              <button className="min-h-11" disabled={busy} onClick={() => update("list")}>Refresh</button>
              <button className="min-h-11" onClick={lock}>Lock</button>
            </div>
          </div>
          {dates.length ? (
            <fieldset disabled={busy} className="min-w-0">
              <select id="host-day" value={date} onChange={(event) => { setSelection(event.target.value); setMessage(""); }}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 font-semibold text-navy-950">
                {dates.map((date) => <option key={date}>{date}</option>)}
              </select>
              <p className="my-4 text-sm text-slate-600">
                Select a time to block or reopen it. Changes show on the site within a minute. Booked times and other Zoom meetings stay reserved.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {items.map(({ slot, state }) => {
                  const label = time.format(new Date(slot));
                  return (
                    <button key={slot} disabled={state === "booked" || state === "busy"}
                      className={`rounded-lg border p-3 font-semibold focus-visible:outline-offset-2 ${styles[state]}`}
                      aria-label={state === "booked" ? label + " booked" : state === "busy" ? label + " busy in Zoom" : (state === "open" ? "Block " : "Reopen ") + label}
                      onClick={() => update(state === "open" ? "block" : "open", [slot])}>
                      {label}
                      <span className="block text-xs font-medium">{{ open: "Open", blocked: "Blocked", booked: "Booked", busy: "Busy in Zoom" }[state]}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold text-teal-700">
                <button className="min-h-11 disabled:text-slate-400" disabled={!open.length}
                  onClick={() => update("block", open.map((item) => item.slot))}>Block all open times</button>
                <button className="min-h-11 disabled:text-slate-400" disabled={!blocked.length}
                  onClick={() => update("open", blocked.map((item) => item.slot))}>Reopen all blocked times</button>
              </div>
            </fieldset>
          ) : <p>No demo dates are available.</p>}
        </>
      )}
      <p role="status" className="mt-3 text-sm font-medium text-slate-700">{message}</p>
    </div>
  );
}
