import { cache } from "react";
import { database } from "@/backend/src/running";
import { readSite } from "@/backend/src/website/website";
import { ORIGINAL, type Site } from "@/modules/website/content";

type Found = { site: Site; /** Where its pictures are: this site, or the portal's address. */ pictures: string };
const held = globalThis as { joyGuruSite?: Found & { at: number } };

/** The website's content. The public site on Hostinger has no database, so it asks the portal at PORTAL_URL. When that fails it keeps showing the last content it had, or the original. */
export const findSite = cache(async (): Promise<Found> => {
  const last = held.joyGuruSite;
  const db = database();
  const portal = process.env.PORTAL_URL;
  if (!db && (!portal || (last && Date.now() - last.at < 30_000))) return last ?? { site: ORIGINAL, pictures: "" };
  let found: Found = last ?? { site: ORIGINAL, pictures: "" };
  try {
    if (db) found = { site: await readSite(db), pictures: "" };
    else {
      const response = await fetch(new URL("/api/site", portal), { cache: "no-store", signal: AbortSignal.timeout(4000) });
      if (!response.ok) throw new Error(`The portal answered ${response.status}`);
      const site = (await response.json()) as Site;
      found = { site: { ...ORIGINAL, ...site, texts: { ...ORIGINAL.texts, ...site.texts } }, pictures: new URL(portal!).origin };
    }
  } catch (error) {
    console.error("The website content could not be read:", error);
  }
  held.joyGuruSite = { ...found, at: Date.now() };
  return found;
});
