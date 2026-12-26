"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const NO_SERVER = "Could not reach the server. Check your connection and try again.";

/** Throws an error whose message can be shown as it is. */
async function call(method: string, address: string, body?: unknown) {
  const response = await fetch(address, { method, cache: "no-store", ...(method !== "GET" && { headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }) }).catch(() => null);
  if (response?.status === 401) window.location.replace("/login"); // the login has ended
  const reply = await response?.json().catch(() => null);
  if (!response || !reply) throw new Error(NO_SERVER);
  if (!response.ok && !reply.errors) throw new Error(reply.message ?? NO_SERVER);
  return reply;
}

type Saved = { id: number; /** A message for each field to fix. Empty when it was saved. */ errors: Record<string, string> };
/** Sends a change to the backend, then loads the records again. Throws when it could not be saved. */
export type Send = (method: "POST" | "PUT" | "DELETE", path: string, body?: unknown) => Promise<Saved>;

/** Loads one part of the backend, such as /api/transport, and keeps it up to date. */
export function useRecords<Records>(api: string) {
  const [records, setRecords] = useState<Records | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const found = await call("GET", api);
      if (turn !== latest.current) return; // a newer load is on its way
      setRecords(found);
      setFailed(false);
    } catch {
      if (turn === latest.current) setFailed(true);
    }
  }, [api]);

  useEffect(() => {
    load();
    // Picks up what others in the office have changed
    window.addEventListener("focus", load);
    // The Back button can bring back a page from before logging out
    const back = (event: PageTransitionEvent) => event.persisted && window.location.reload();
    window.addEventListener("pageshow", back);
    return () => {
      window.removeEventListener("focus", load);
      window.removeEventListener("pageshow", back);
    };
  }, [load]);

  const send: Send = async (method, path, body) => {
    const saved = { id: 0, errors: {}, ...(await call(method, api + path, body)) } as Saved;
    if (!Object.keys(saved.errors).length) await load();
    return saved;
  };
  return { records, failed, load, send };
}
