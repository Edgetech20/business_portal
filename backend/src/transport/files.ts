import { resolve } from "node:path";

/** A folder that outlives updates. Hostinger replaces everything in a site's hbuilds folder each time, so it goes beside that, not inside. */
export function keptFolder(name: string, chosen?: string, cwd = process.cwd()) {
  if (chosen) return chosen;
  const [site, inside] = cwd.split(/[\\/]hbuilds[\\/]/);
  return inside ? `${site}/joy-guru-${name}` : resolve(cwd, "backend", name);
}
/** Tests set FILES_DIR, so they cannot touch real files. */
export const FILES = keptFolder("files", process.env.FILES_DIR);
