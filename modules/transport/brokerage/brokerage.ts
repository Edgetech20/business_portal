import type { TripMoney } from "../ledger/ledger.ts";

export const STATES = ["Received", "Partly received", "Pending", "Disputed"] as const;
export type State = (typeof STATES)[number];

/** How far a booking's brokerage has come in. A dispute ends once it is paid. */
export const stateOf = ({ received, pending, dispute }: Pick<TripMoney, "received" | "pending" | "dispute">): State =>
  pending <= 0 ? "Received" : dispute ? "Disputed" : received ? "Partly received" : "Pending";

export type Share = TripMoney & { state: State };

/** Totals for the cards. Disputed money is kept out of pending, so the parts add up to what is earned. */
export const totals = (rows: Pick<Share, "brokerage" | "received" | "pending" | "state">[]) =>
  rows.reduce(
    (sum, { brokerage, received, pending, state }) => ({
      earned: sum.earned + brokerage,
      received: sum.received + received,
      pending: sum.pending + (state === "Disputed" ? 0 : pending),
      disputed: sum.disputed + (state === "Disputed" ? pending : 0),
    }),
    { earned: 0, received: 0, pending: 0, disputed: 0 },
  );
