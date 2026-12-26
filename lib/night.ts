/** True from 6 pm to 6 am in India, whatever the clock zone of the server or computer. India has no daylight saving. */
export function isNight(time: number) {
  const hour = (time / 3_600_000 + 5.5) % 24;
  return hour < 6 || hour >= 18;
}
