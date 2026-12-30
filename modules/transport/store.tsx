"use client";

import { createContext, useContext } from "react";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { useRecords, type Send } from "@/lib/records";
import type { Lists } from "./lists";

export const API = "/api/transport";
export const fileLink = (document: number) => `${API}/documents/${document}/file`;

const Context = createContext<(Lists & { send: Send; /** Reads everything again. */ load: () => Promise<void> }) | null>(null);

/** Loads the Transport records from the backend and shares them with every Transport page. */
export function TransportStore({ children }: { children: React.ReactNode }) {
  const { records, failed, load, send } = useRecords<Lists>(API);
  const problem = failed && <LoadFailed stale={Boolean(records)} onRetry={load} />;
  if (!records) return problem || <Loading />;
  return <Context.Provider value={{ ...records, send, load }}>{problem}{children}</Context.Provider>;
}

export function useTransport() {
  const store = useContext(Context);
  if (!store) throw new Error("useTransport needs TransportStore around it");
  return store;
}
