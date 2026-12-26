/** One month of transport. Amounts are whole rupees. `due` is the balance at the end of the month. */
export type Month = {
  month: string;
  trips: number;
  brokerage: number;
  received: number;
  expenses: number;
  /** Brokerage less expenses. */
  profit: number;
  due: number;
};

/** Change from one amount to another as "+18%". Empty when there is nothing to compare with. */
export function percentChange(now: number, before: number) {
  if (before <= 0) return "";
  const percent = Math.round(((now - before) / before) * 100);
  return `${percent > 0 ? "+" : percent < 0 ? "\u2212" : ""}${Math.abs(percent)}%`;
}
