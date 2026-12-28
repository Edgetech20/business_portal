export type Filter = { words: string; choice: string; from: string; to: string; down: boolean };
export const NO_FILTER: Filter = { words: "", choice: "", from: "", to: "", down: false };

type Rules<Row> = {
  /** The words a row can be found by. */
  text?: (row: Row) => string;
  match?: (row: Row, choice: string) => boolean;
  /** YYYY-MM-DD */
  date?: (row: Row) => string;
  compare?: (a: Row, b: Row) => number;
};

/** Rows that have every search word, the chosen status and a date in the range, sorted. */
export function findRows<Row>(rows: Row[], { words, choice, from, to, down }: Filter, { text, match, date, compare }: Rules<Row>) {
  const wanted = words.toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.filter((row) => {
    if (choice && match && !match(row, choice)) return false;
    if (date && ((from && date(row) < from) || (to && date(row) > to))) return false;
    const all = text?.(row).toLowerCase() ?? "";
    return wanted.every((word) => all.includes(word));
  });
  return compare ? found.sort((a, b) => compare(a, b) * (down ? -1 : 1)) : found;
}

export const nextId = (rows: { id: number }[]) => Math.max(0, ...rows.map(({ id }) => id)) + 1;

/** Changes one row, or adds it when there is no id yet. */
export const put = <Row extends { id: number }>(rows: Row[], id: number | undefined, details: Omit<Row, "id">) =>
  id ? rows.map((row) => (row.id === id ? { ...row, ...details } : row)) : [...rows, { ...details, id: nextId(rows) } as Row];

/** The page numbers to show: the first, the last and those around the current one. 0 stands for a gap. */
export function pageNumbers(current: number, pages: number) {
  const near = Array.from({ length: pages }, (_, i) => i + 1).filter((page) => page === 1 || page === pages || Math.abs(page - current) <= 1);
  return near.flatMap((page, i) => (i && page - near[i - 1] === 2 ? [page - 1, page] : i && page - near[i - 1] > 2 ? [0, page] : [page]));
}

/** CSV text for Excel. Text that Excel would run as a formula is given a leading quote mark. */
export function toCsv(rows: (string | number)[][]) {
  const cell = (value: string | number) => {
    const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
