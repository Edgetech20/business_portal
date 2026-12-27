import { resolve } from "node:path";

/** Hostinger replaces everything in a site's hbuilds folder on each update, so documents go beside it, not inside. */
export function filesFolder(cwd: string, chosen?: string) {
  if (chosen) return chosen;
  const [site, inside] = cwd.split(/[\\/]hbuilds[\\/]/);
  return inside ? `${site}/joy-guru-files` : resolve(cwd, "backend/files");
}
/** Tests set FILES_DIR, so they cannot touch real files. */
export const FILES = filesFolder(process.cwd(), process.env.FILES_DIR);
