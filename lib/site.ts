import { cache } from "react";
import { database } from "@/backend/src/running";
import { readSite } from "@/backend/src/website/website";
import { ORIGINAL, type Site } from "@/modules/website/content";

const held = globalThis as { joyGuruSite?: Site };

/** The website's content. When the database cannot be read it keeps showing the last content it had, or the original. */
export const findSite = cache(async (): Promise<Site> => {
  const db = database();
  try {
    if (db) held.joyGuruSite = await readSite(db);
  } catch (error) {
    console.error("The website content could not be read:", error);
  }
  return held.joyGuruSite ?? ORIGINAL;
});
