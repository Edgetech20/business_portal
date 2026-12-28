import { Clouds } from "./road-scene";

/** Where the words are, on a computer and on a phone: from and to, x in percent and y in pixels. No star goes behind them. */
const WORDS = [[0, 12, 0, 75], [70, 100, 0, 75], [43, 57, 90, 125], [10, 40, 180, 335], [60, 90, 180, 335], [92, 100, 110, 175]];
const PHONE_WORDS = [[0, 100, 0, 108], [28, 100, 108, 152], [10, 90, 152, 285]];
const clear = (words: number[][], x: number, y: number) => !words.some(([left, right, top, bottom]) => x > left && x < right && y > top && y < bottom);
const shownAt = (x: number, y: number) => `${clear(WORDS, x, y) ? "" : "lg:hidden"} ${clear(PHONE_WORDS, x, y) ? "" : "max-lg:hidden"}`;
/** Fixed places that look scattered: x in percent, y in pixels, size. */
const STARS = Array.from({ length: 130 }, (_, i) => [(i * 61.803) % 100, 10 + ((i * 137.5) % 380), 0.7 + ((i * 7) % 5) * 0.22]);
const SPARKLES = [[9, 130, 1], [27, 60, 0.7], [44, 190, 0.8], [57, 40, 1], [66, 150, 0.7], [92, 300, 0.9]];

/** Sky of the portal: sun, clouds and birds by day; moon, stars and a shooting star after dark. Motion is in globals.css. */
export function PortalSky() {
  return (
    <>
      <div className="hidden in-[.night]:block">
        <svg className="absolute inset-0 size-full">
          {[0, 1, 2].map((group) => (
            <g key={group} className="sky-twinkle" style={{ animationDelay: `${group * -1.7}s` }} fill="#ffffff">
              {STARS.filter((_, i) => i % 3 === group).map(([x, y, size]) => <circle key={x} className={shownAt(x, y)} cx={`${x.toFixed(2)}%`} cy={y} r={size} />)}
            </g>
          ))}
          {SPARKLES.map(([x, y, size], i) => (
            <svg key={x} x={`${x}%`} y={y} className={`overflow-visible ${shownAt(x, y)}`}>
              <path className="sky-twinkle" style={{ animationDelay: `${i * -0.9}s` }} transform={`scale(${size})`} d="M0-8Q1-1 8 0Q1 1 0 8Q-1 1-8 0Q-1-1 0-8Z" fill="#fff3cf" />
            </svg>
          ))}
        </svg>
        <span className="sky-shooting absolute top-16 left-[62%] h-0.5 w-28 rounded-full bg-linear-to-r from-white to-transparent" />
        <svg viewBox="242 24 42 42" className="absolute top-28 right-4 w-8 lg:top-30 lg:right-9 lg:w-10.5"><path d="M262 26A20 20 0 1 0 282 56A17 17 0 0 1 262 26Z" fill="#f4ecd2" /></svg>
      </div>
      <div className="hidden vivid-day:block">
        <svg viewBox="0 0 200 200" className="absolute top-25 right-1 w-16 lg:top-24 lg:right-2 lg:w-40">
          <circle cx={100} cy={100} r={96} fill="#fff2b8" fillOpacity={0.35} />
          <g className="sky-rays" stroke="#ffc93c" strokeWidth={7} strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => <path key={i} d={i % 2 ? "M100 36V28" : "M100 36V20"} transform={`rotate(${i * 30} 100 100)`} />)}
          </g>
          <circle cx={100} cy={100} r={52} fill="#ffe58a" />
          <circle cx={100} cy={100} r={43} fill="#ffc93c" />
          <path d="M72 92A30 30 0 0 1 92 71" fill="none" stroke="#fff3cf" strokeWidth={6} strokeLinecap="round" />
        </svg>
        <div className="absolute inset-x-0 top-24 bottom-0"><Clouds /></div>
        <svg viewBox="0 0 120 50" className="sky-birds absolute top-24 left-[36%] w-16 lg:top-32 lg:w-24">
          <path d="M4 24Q12 14 20 24Q28 14 36 24M46 10Q53 1 60 10Q67 1 74 10M78 34Q85 25 92 34Q99 25 106 34" fill="none" stroke="#3b5877" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </>
  );
}
