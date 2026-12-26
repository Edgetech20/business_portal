/** Round whole-number axis values from the top down to 0, in about four steps. */
export function axisTicks(max: number) {
  if (max <= 0) return [1, 0];
  const rough = Math.max(1, max / 4);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough && Number.isInteger(n))!;
  const steps = Math.ceil(max / step);
  return Array.from({ length: steps + 1 }, (_, i) => (steps - i) * step);
}
