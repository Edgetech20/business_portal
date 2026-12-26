"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { useRecords } from "@/lib/records";
import type { Account } from "./user";

const Context = createContext<ReturnType<typeof useRecords<Account>> | null>(null);

/** Who is using the portal, for the sidebar, the account menu and the account pages. */
export function AccountStore({ children }: { children: ReactNode }) {
  return <Context.Provider value={useRecords<Account>("/api/account")}>{children}</Context.Provider>;
}

export function useAccount() {
  const store = useContext(Context);
  if (!store) throw new Error("useAccount needs AccountStore around it");
  return store;
}

/** Shows a page once the account is loaded. */
export function WithAccount({ children }: { children: (account: Account) => ReactNode }) {
  const { records, failed, load } = useAccount();
  const problem = failed && <LoadFailed stale={Boolean(records)} onRetry={load} />;
  if (!records) return problem || <Loading />;
  return <>{problem}{children(records)}</>;
}
