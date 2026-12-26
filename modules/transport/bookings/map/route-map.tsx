"use client";

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Truck } from "@/components/brand/truck";
import { Icon } from "@/components/ui/icon";
import { findPlace, fit, kilometres, LAND, move, PLACES, project, RIVERS, type Place, type View } from "./places";

type Point = { x: number; y: number };
const on = (view: View, { x, y }: Point) => ({ x: x * view.scale + view.x, y: y * view.scale + view.y });

/** Largest towns in view whose names do not run into each other or into the cards of the two ends. */
function townsIn(view: View, width: number, height: number, ends: Point[]) {
  const taken = ends.map(({ x, y }) => ({ left: x - 100, right: x + 100, top: y - 62, bottom: y + 62 }));
  const towns: (Point & { name: string })[] = [];
  for (const place of PLACES) {
    const { x, y } = on(view, place);
    if (x < 8 || x > width - 60 || y < 14 || y > height - 14) continue;
    const box = { left: x - 6, right: x + 14 + place.name.length * 6.5, top: y - 12, bottom: y + 12 };
    if (taken.some((one) => box.left < one.right && box.right > one.left && box.top < one.bottom && box.bottom > one.top)) continue;
    taken.push(box);
    towns.push({ x, y, name: place.name });
    if (towns.length === 18) break;
  }
  return towns;
}

/** Puts a card beside each town where it covers no other card or marker. One with no free side is left out: the list under the map names it too. */
function cardsFor(ends: { at: Point; wide: number }[], width: number, height: number) {
  const tall = 46;
  const taken = ends.map(({ at }) => ({ left: at.x - 9, right: at.x + 9, top: at.y - 9, bottom: at.y + 9 }));
  const middle = ends.reduce((sum, { at }) => sum + at.y, 0) / ends.length;
  return ends.map(({ at, wide }, i) => {
    const across = Math.max(8, Math.min(width - wide - 8, at.x - wide / 2));
    const above = { left: across, top: at.y - 14 - tall };
    const below = { left: across, top: at.y + 14 };
    const sides = [{ left: at.x + 14, top: at.y - tall / 2 }, { left: at.x - 14 - wide, top: at.y - tall / 2 }];
    const spot = [...(at.y < middle - 30 ? [above, below] : [below, above]), ...sides].find(
      ({ left, top }) => left >= 8 && left + wide <= width - 8 && top >= 4 && top + tall <= height - 4 && !taken.some((one, other) => other !== i && left < one.right && left + wide > one.left && top < one.bottom && top + tall > one.top),
    );
    if (spot) taken.push({ ...spot, right: spot.left + wide, bottom: spot.top + tall });
    return spot;
  });
}

type Road = { km: number; line: Point[] };
const full = (place: Place) => `${place.name}, ${place.state}`;
/** Names a pair of towns. Empty until both are known and different. */
const pairOf = (start?: Place, end?: Place) => (start && end && start !== end ? `${full(start)}|${full(end)}` : "");

/** The road for each pair of towns. Left out while it is being found, null when there is none. */
function useRoads(pairs: string[]) {
  const [roads, setRoads] = useState<Record<string, Road | null>>({});
  const wanted = [...new Set(pairs.filter(Boolean))].join("\n");
  const missing = useEffectEvent(() => wanted.split("\n").filter((pair) => pair && !(pair in roads)));
  useEffect(() => {
    const stop = new AbortController();
    for (const pair of missing()) {
      const [from, to] = pair.split("|");
      const found = (road: Road | null) => setRoads((all) => ({ ...all, [pair]: road }));
      fetch(`/api/route?${new URLSearchParams({ from, to })}`, { signal: stop.signal })
        .then((reply) => (reply.ok ? reply.json() : { route: null }))
        .then(({ route }: { route: { km: number; line: [number, number][] } | null }) => found(route && { km: route.km, line: route.line.map(([lon, lat]) => project(lon, lat)) }))
        .catch(() => stop.signal.aborted || found(null));
    }
    return () => stop.abort();
  }, [wanted]);
  return roads;
}

function message(unknownTown: string, from: string, to: string, start?: Place, end?: Place, road?: Road | null): [string, string] {
  const unknown = [!start && from.trim(), !end && to.trim()].filter(Boolean).join(" and ");
  if (unknown) return [`${unknown} is not on the map`, unknownTown];
  if (start && end) return [`${from.trim()} to ${to.trim()}`, start === end ? "Within the same town" : road === undefined ? "Finding the road" : road ? `About ${road.km.toLocaleString("en-IN")} km by road` : `About ${kilometres(start, end).toLocaleString("en-IN")} km in a straight line`];
  if (start || end) return [(start ?? end)!.name, start ? "Now enter the drop town." : "Now enter the pickup town."];
  return ["Route map", "Enter the pickup and drop towns to see the route."];
}

type Route = { from: string; to: string; loadAt: string; unloadAt: string };
/** One for each load. */
const COLOURS = ["var(--color-primary)", "#d9660b", "var(--color-ok)", "#8b3fc7", "var(--color-danger)", "var(--color-navy)"];
type Stop = { place: Place; name: string; address: string; pickups: number[]; drops: number[] };

/** Every town where something is picked up or dropped, once each, with the numbers of the loads. */
function stopsOf(routes: (Route & { start?: Place; end?: Place })[]) {
  const stops = new Map<Place, Stop>();
  routes.forEach(({ start, end, from, to, loadAt, unloadAt }, i) => {
    for (const [place, name, address, key] of [[start, from, loadAt, "pickups"], [end, to, unloadAt, "drops"]] as const) {
      if (!place) continue;
      const stop = stops.get(place) ?? { place, name: name.trim(), address: address.trim(), pickups: [], drops: [] };
      stop[key].push(i + 1);
      stops.set(place, stop);
    }
  });
  return [...stops.values()];
}

/** India drawn as shapes, zoomed to the route of each load, with the lorry driving along the first. Roads come from our own backend; nothing is sent to a map service. */
export function RouteMap({ routes, unknownTown = "You can still save the booking.", scrolls }: { routes: Route[]; unknownTown?: string; /** The page around it scrolls, so the wheel and one finger are left to the page. */ scrolls?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const watch = new ResizeObserver(([{ contentRect }]) => setSize({ width: contentRect.width, height: contentRect.height }));
    watch.observe(box.current!);
    // Added by hand because React's own wheel handler cannot stop the page from scrolling
    const element = box.current!;
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      watch.disconnect();
      element.removeEventListener("wheel", onWheel);
    };
  }, []);

  const places = routes.map((route) => ({ ...route, start: findPlace(route.from), end: findPlace(route.to) }));
  const pairs = places.map(({ start, end }) => pairOf(start, end));
  const roads = useRoads(pairs);
  const stops = stopsOf(places);
  const fitted = fit([...stops.map(({ place }) => place), ...pairs.flatMap((pair) => roads[pair]?.line ?? [])], width, height);
  // Where the person moved the map to. Dropped when the route or the size changes.
  const [moved, setMoved] = useState<{ on: string; view: View }>();
  const shown = `${stops.map(({ place }) => full(place)).join()}-${pairs.join()}-${width}-${height}-${pairs.filter((pair) => roads[pair]).length}`;
  const own = moved?.on === shown;
  const view = own ? moved.view : fitted;
  const go = (by: Parameters<typeof move>[3]) =>
    setMoved((last) => ({ on: shown, view: move(last?.on === shown ? last.view : fitted, width, height, by) }));
  const spot = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { left, top } = box.current!.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };
  const onWheel = useEffectEvent((event: WheelEvent) => {
    if (scrolls && !event.ctrlKey) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode ? 33 : 1);
    go({ times: Math.exp(-Math.max(-150, Math.min(150, pixels)) * (event.ctrlKey ? 0.01 : 0.002)), at: spot(event) });
  });

  // One finger or the mouse slides the map; two fingers also zoom it
  const fingers = useRef(new Map<number, Point>());
  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, spot(event));
  }
  function onPointerMove(event: PointerEvent) {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const now = spot(event);
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, now);
    const share = other ? 0.5 : 1; // the middle of two fingers moves half as far as one of them
    const apart = (point: Point) => Math.max(20, Math.hypot(point.x - other!.x, point.y - other!.y));
    go({ dx: (now.x - before.x) * share, dy: (now.y - before.y) * share, ...(other && { times: apart(now) / apart(before), at: { x: (before.x + other.x) / 2, y: (before.y + other.y) / 2 } }) });
  }
  const onPointerEnd = (event: PointerEvent) => void fingers.current.delete(event.pointerId);
  function onKeyDown(event: KeyboardEvent) {
    const by = { ArrowLeft: { dx: 60 }, ArrowRight: { dx: -60 }, ArrowUp: { dy: 60 }, ArrowDown: { dy: -60 }, "+": { times: 1.5 }, "=": { times: 1.5 }, "-": { times: 1 / 1.5 } }[event.key];
    if (!by) return;
    event.preventDefault();
    go(by);
  }

  const several = routes.length > 1;
  const ends = stops.map((stop) => {
    const work = [stop.pickups.length && `Pickup ${stop.pickups.join(", ")}`, stop.drops.length && `Drop ${stop.drops.join(", ")}`].filter(Boolean).join(", ");
    const detail = several ? work : stop.address;
    // About as wide as its text; longer text is cut off
    return { ...stop, detail, at: on(view, stop.place), wide: Math.min(190, width / 2 - 12, 52 + Math.max(stop.name.length * 8.4, detail.length * 6.8)) };
  });
  const cards = cardsFor(ends, width, height);
  // Loads on the same road share its line. A plain curve where no road joins the towns, such as to an island.
  const lines = places.flatMap(({ start, end }, i) => {
    const road = roads[pairs[i]];
    if (!pairs[i] || road === undefined || pairs.indexOf(pairs[i]) < i) return [];
    const [a, b] = [on(view, start!), on(view, end!)];
    return [{ i, back: b.x < a.x, path: road ? `M${road.line.map((point) => on(view, point)).map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}` : curve(a, b) }];
  });
  const key = `${shown}-${lines.length}`;

  return (
    <div className="relative flex h-full flex-col bg-steel-1">
      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label="Route map. Arrow keys move it, plus and minus zoom."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        className={`relative min-h-0 flex-1 cursor-grab ${scrolls ? "touch-pan-y" : "touch-none"} overflow-hidden select-none focus-visible:-outline-offset-2 active:cursor-grabbing`}
      >
      {width > 0 && (
        <>
          <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full" aria-hidden="true">
            <g className="map-move" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, transition: own ? "none" : undefined }} strokeLinejoin="round">
              {LAND.map((shape, i) => <path key={i} d={shape} fill="var(--color-thead)" stroke="var(--color-steel-3)" vectorEffect="non-scaling-stroke" />)}
              <path d={RIVERS} fill="none" stroke="var(--color-sky)" strokeOpacity={0.45} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            </g>
            <g key={key}>
              <g className="map-in" fontSize={11} fontWeight={500} fill="var(--color-ink-meta)">
                {townsIn(view, width, height, ends.map(({ at }) => at)).map(({ x, y, name }) => (
                  <g key={`${name}${x}`}>
                    <circle cx={x} cy={y} r={2.5} fill="var(--color-steel-4)" />
                    <text x={x + 7} y={y + 4} stroke="var(--color-thead)" strokeWidth={3} paintOrder="stroke">{name}</text>
                  </g>
                ))}
              </g>
              {/* Later loads are drawn wider and underneath, so a road they share shows a stripe for each */}
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {lines.map(({ i, path }) => <path key={i} d={path} pathLength={1} strokeDasharray={1} className="map-draw" stroke="var(--color-canvas)" strokeWidth={9 + i * 4} />)}
                {lines.toReversed().map(({ i, path }) => <path key={i} d={path} pathLength={1} strokeDasharray={1} className="map-draw" stroke={COLOURS[i]} strokeWidth={4 + i * 4} />)}
              </g>
            </g>
          </svg>

          {ends.map((stop, i) => <End key={`${full(stop.place)}-${key}`} {...stop} card={cards[i]} />)}
          {lines[0] && (
            <div key={`lorry-${key}`} className="map-lorry absolute top-0 left-0 w-22" style={{ offsetPath: `path("${lines[0].path}")` }}>
              <Truck line="TRANSPORT" flip={lines[0].back} className="w-full" />
            </div>
          )}
        </>
      )}
      </div>
      <div className="absolute top-3 right-3 flex flex-col divide-y divide-line overflow-hidden rounded-control bg-canvas shadow-card">
        {([["zoomIn", "Zoom in", () => go({ times: 1.5 })], ["zoomOut", "Zoom out", () => go({ times: 1 / 1.5 })], ["fit", "Show every route", () => setMoved(undefined)]] as const).map(([icon, label, run]) => (
          <button key={icon} type="button" onClick={run} aria-label={label} title={label} className="flex size-9 items-center justify-center text-ink-list transition-colors hover:bg-chrome focus-visible:-outline-offset-2">
            <Icon name={icon} className="size-4" />
          </button>
        ))}
      </div>
      <div role="status" className="max-h-22 overflow-y-auto bg-canvas px-4 py-2 lg:absolute lg:max-h-none lg:bottom-3 lg:left-3 lg:max-w-[calc(100%-1.5rem)] lg:rounded-control lg:px-3 lg:shadow-card">
        {places.map(({ from, to, start, end }, i) => {
          const [title, detail] = message(unknownTown, from, to, start, end, roads[pairs[i]]);
          return (
            <div key={i} className={several ? "flex items-baseline gap-2 not-first:mt-1" : ""}>
              {several && <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLOURS[Math.max(0, pairs[i] ? pairs.indexOf(pairs[i]) : i)] }} />}
              <p className="truncate text-cell font-semibold text-ink">{several && `${i + 1}. `}{title}</p>
              <p className="shrink-0 text-helper text-ink-meta">{detail}</p>
            </div>
          );
        })}
      </div>
      <p className="absolute right-2 bottom-1 text-[0.625rem] text-ink-meta max-lg:hidden">Map data: © OpenStreetMap, DataMeet, GeoNames, Natural Earth</p>
    </div>
  );
}

/** A gentle bend, upwards on the screen, from one point to the other. */
function curve(a: Point, b: Point) {
  const side = b.x < a.x ? -1 : 1;
  const bend = { x: (a.x + b.x) / 2 + (b.y - a.y) * 0.16 * side, y: (a.y + b.y) / 2 - (b.x - a.x) * 0.16 * side };
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${bend.x.toFixed(1)} ${bend.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** Marker for a pickup or drop town, with its card. Green where goods are only dropped. */
function End({ name, detail, pickups, at, wide, card }: { name: string; detail: string; pickups: number[]; at: Point; wide: number; card?: { left: number; top: number } }) {
  const end = !pickups.length;
  return (
    <div className="map-in">
      <span className={`absolute size-4 -translate-1/2 rounded-full border-3 border-canvas shadow-md ${end ? "bg-ok" : "bg-primary"}`} style={{ left: at.x, top: at.y }} />
      {card && (
        <div className="absolute flex h-11.5 items-center gap-1.5 rounded-control bg-canvas px-2.5 shadow-md" style={{ ...card, width: wide }}>
          <Icon name="pin" className={`size-4 shrink-0 ${end ? "text-ok" : "text-primary"}`} />
          <div className="min-w-0">
            <p className="truncate text-cell leading-4.5 font-semibold text-ink"><span className="sr-only">{end ? "Drop " : "Pickup "}</span>{name}</p>
            {detail && <p className="truncate text-helper text-ink-meta">{detail}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
