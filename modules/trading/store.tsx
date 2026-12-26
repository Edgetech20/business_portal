"use client";

import { createContext, useContext } from "react";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { useRecords, type Send } from "@/lib/records";
import type { Lists } from "./lists";

export const API = "/api/trading";
const Context = createContext<(Lists & { send: Send }) | null>(null);

/** Loads the Trading records from the backend and shares them with every Trading page. */
export function TradingStore({ children }: { children: React.ReactNode }) {
  const { records, failed, load, send } = useRecords<Lists>(API);
  const problem = failed && <LoadFailed stale={Boolean(records)} onRetry={load} />;
  if (!records) return problem || <Loading />;
  return <Context.Provider value={{ ...records, send }}>{problem}{children}</Context.Provider>;
}

export function useTrading() {
  const store = useContext(Context);
  if (!store) throw new Error("useTrading needs TradingStore around it");
  return store;
}
