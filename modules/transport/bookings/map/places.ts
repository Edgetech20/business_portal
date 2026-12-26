import india from "./india.json" with { type: "json" };

// india.json: state outlines from DataMeet (CC BY 4.0), towns from GeoNames (CC BY 4.0), rivers from Natural Earth.
// Outlines are already in map units: 20 to a degree of longitude, starting at 68 E, 38 N.
export const LAND = india.land;
export const RIVERS = india.rivers;
export const SIZE = { width: 590, height: 710 };

export type Place = { name: string; also: string[]; state: string; lat: number; lon: number; x: number; y: number };

const mercator = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const TOP = mercator(38);
const plain = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");

/** Where a longitude and latitude are in map units. */
export const project = (lon: number, lat: number) => ({ x: (lon - 68) * 20, y: (TOP - mercator(lat)) * 20 });

/** Towns, largest first. */
export const PLACES: Place[] = india.places.map((line) => {
  const [name, also, state, lat, lon] = line.split("|");
  return { name, also: also ? also.split(",") : [], state: india.states[Number(state)], lat: Number(lat), lon: Number(lon), ...project(Number(lon), Number(lat)) };
});

const byName = new Map<string, Place>();
for (const place of PLACES) for (const key of [plain(place.name), plain(place.name + place.state)]) if (!byName.has(key)) byName.set(key, place);
for (const place of PLACES) for (const other of place.also) if (!byName.has(plain(other))) byName.set(plain(other), place);

/** The town typed, as "Burdwan", "burdwan" or "Durgapur, West Bengal". The largest one when several share a name. */
export const findPlace = (typed: string) => byName.get(plain(typed));

/** Towns starting with what is typed. The state is added only where the name alone means another town. */
export function suggest(typed: string) {
  const start = plain(typed);
  if (start.length < 2) return [];
  return PLACES.filter(({ name, also }) => [name, ...also].some((one) => plain(one).startsWith(start)))
    .slice(0, 8)
    .map((place) => ({ value: findPlace(place.name) === place ? place.name : `${place.name}, ${place.state}`, state: place.state }));
}

/** Straight-line distance. Road distance is longer. */
export function kilometres(a: Place, b: Place) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
}

export type View = { scale: number; x: number; y: number };

const CLOSEST = 120;
/** Zooms by `times` around a spot in the box, and slides by `dx` and `dy`. Stops at the whole of India, and never leaves it. */
export function move(view: View, width: number, height: number, { times = 1, at = { x: width / 2, y: height / 2 }, dx = 0, dy = 0 }: { times?: number; at?: { x: number; y: number }; dx?: number; dy?: number }): View {
  const furthest = Math.min(fit([], width, height).scale, view.scale);
  const scale = Math.max(furthest, Math.min(CLOSEST, view.scale * times));
  const keep = (from: number, spot: number, by: number, box: number, size: number) => {
    const to = spot - ((spot - from) / view.scale) * scale + by;
    return Math.max(box / 2 - size * scale, Math.min(box / 2, to));
  };
  return { scale, x: keep(view.x, at.x, dx, width, SIZE.width), y: keep(view.y, at.y, dy, height, SIZE.height) };
}

/** Zoom and position that show the given towns in a box, or all of India when there are none. */
export function fit(points: { x: number; y: number }[], width: number, height: number): View {
  const all = points.length ? points : [{ x: 0, y: 0 }, { x: SIZE.width, y: SIZE.height }];
  const [xs, ys] = [all.map(({ x }) => x), all.map(({ y }) => y)];
  const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  // Room at the edges for the town cards
  const [padX, padY] = points.length ? [Math.min(110, width * 0.22), Math.min(120, height * 0.3)] : [16, 16];
  const closest = Math.min(width, height) / (points.length === 1 ? 60 : 22);
  const scale = Math.min(closest, (width - 2 * padX) / (Math.max(...xs) - Math.min(...xs) || 0.01), (height - 2 * padY) / (Math.max(...ys) - Math.min(...ys) || 0.01));
  return { scale, x: width / 2 - middle.x * scale, y: height / 2 - middle.y * scale };
}
