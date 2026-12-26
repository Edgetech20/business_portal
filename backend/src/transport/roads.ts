import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { findPlace } from "../../../modules/transport/bookings/map/places.ts";

/** Longitude and latitude. */
export type Point = [number, number];
/** Main roads between towns. Nodes are where roads meet, or a town's nearest point. */
type Roads = { nodes: Point[]; edges: { a: number; b: number; km: number; minutes: number; line: Point[] }[]; at: number[][] };

const FILE = resolve(import.meta.dirname, "../../data/roads.json");
/** A town further than this from any main road, such as one on an island, has no route. */
const REACH = 25;

export function kilometres([lon, lat]: Point, [lon2, lat2]: Point) {
  const rad = Math.PI / 180;
  return Math.hypot((lon2 - lon) * Math.cos(((lat + lat2) / 2) * rad), lat2 - lat) * 111.2;
}

/** Drops points that are within `slack` degrees of the line without them. */
export function simplify(line: Point[], slack: number): Point[] {
  const keep = new Uint8Array(line.length).fill(0);
  keep[0] = keep[line.length - 1] = 1;
  const parts: [number, number][] = [[0, line.length - 1]];
  for (let part; (part = parts.pop()); ) {
    const [from, to] = part;
    const [[x, y], [x2, y2]] = [line[from], line[to]];
    const [dx, dy] = [x2 - x, y2 - y];
    const size = dx * dx + dy * dy;
    let worst = slack;
    let at = 0;
    for (let i = from + 1; i < to; i++) {
      const t = size && Math.max(0, Math.min(1, ((line[i][0] - x) * dx + (line[i][1] - y) * dy) / size));
      const off = Math.hypot(line[i][0] - x - t * dx, line[i][1] - y - t * dy);
      if (off > worst) [worst, at] = [off, i];
    }
    if (at) {
      keep[at] = 1;
      parts.push([from, at], [at, to]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** Quickest way from one node to all others, or until `goal`. `via` is the road each node was reached by. */
export function quickest(count: number, edges: { a: number; b: number; minutes: number }[], at: number[][], start: number, goal = -1, limit = Infinity) {
  const best = new Float64Array(count).fill(Infinity);
  const via = new Int32Array(count).fill(-1);
  const order: number[] = [];
  // Binary heap of [minutes, node]
  const heap: [number, number][] = [[0, start]];
  best[start] = 0;
  while (heap.length) {
    const [minutes, node] = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= heap.length) break;
        if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
        if (heap[child][0] >= last[0]) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    if (minutes > best[node]) continue;
    order.push(node);
    if (node === goal || minutes > limit) break;
    for (const e of at[node]) {
      const { a, b, minutes: more } = edges[e];
      const next = a === node ? b : a;
      if (minutes + more >= best[next]) continue;
      best[next] = minutes + more;
      via[next] = e;
      let i = heap.push([best[next], next]) - 1;
      for (let up; i && heap[(up = (i - 1) >> 1)][0] > heap[i][0]; i = up) [heap[i], heap[up]] = [heap[up], heap[i]];
    }
  }
  return { via, order };
}

let loaded: Roads | undefined;
/** roads.json: main roads from OpenStreetMap (ODbL), kept where they are the quickest way between towns. Numbers are ten-thousandths of a degree, each counted from the one before. */
function roads(): Roads {
  if (loaded) return loaded;
  const file = JSON.parse(readFileSync(FILE, "utf8")) as { nodes: number[]; edges: [number, number, number, number, number[]][] };
  const points = (flat: number[], [x, y] = [0, 0]) => Array.from({ length: flat.length / 2 }, (_, i): Point => [(x += flat[2 * i]) / 1e4, (y += flat[2 * i + 1]) / 1e4]);
  const nodes = points(file.nodes);
  const at: number[][] = nodes.map(() => []);
  const edges = file.edges.map(([a, b, km, minutes, line], i) => {
    at[a].push(i);
    at[b].push(i);
    return { a, b, km: km / 10, minutes: minutes / 10, line: [nodes[a], ...points(line, nodes[a].map((n) => Math.round(n * 1e4)) as Point), nodes[b]] };
  });
  return (loaded = { nodes, edges, at });
}

/** The road between two towns, or null when either is unknown or no road joins them. */
export function findRoute(from: string, to: string): { km: number; line: Point[] } | null {
  const [start, end] = [findPlace(from), findPlace(to)];
  if (!start || !end || start === end) return null;
  const { nodes, edges, at } = roads();
  const [a, b] = [start, end].map((town) => {
    const here: Point = [town.lon, town.lat];
    let near = { node: -1, km: REACH };
    nodes.forEach((node, i) => {
      const km = kilometres(here, node);
      if (km < near.km) near = { node: i, km };
    });
    return { ...near, here };
  });
  if (a.node < 0 || b.node < 0) return null;
  const { via } = quickest(nodes.length, edges, at, a.node, b.node);
  if (a.node !== b.node && via[b.node] < 0) return null;

  let km = a.km + b.km;
  const back: Point[] = [b.here];
  for (let node = b.node; node !== a.node; ) {
    const edge = edges[via[node]];
    km += edge.km;
    back.push(...(edge.b === node ? edge.line.toReversed() : edge.line));
    node = edge.b === node ? edge.a : edge.b;
  }
  const line = [...back, a.here].reverse();
  const [lons, lats] = [line.map(([lon]) => lon), line.map(([, lat]) => lat)];
  // Drops bends too small to see, but keeps enough for zooming in on a long route
  return { km: Math.round(km), line: simplify(line, Math.min(0.002, Math.max(Math.max(...lons) - Math.min(...lons), Math.max(...lats) - Math.min(...lats)) / 1500)) };
}
