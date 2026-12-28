const KEEP = new Set(["b", "i", "u", "ol", "ul", "li", "p", "br"]);
const SAME: Record<string, string> = { strong: "b", em: "i", div: "p" };

/** Keeps bold, italic, underline, paragraphs and lists, without any attributes. Every other tag goes, so the result is safe to show. Empty when there are no words. */
export function cleanRich(html: string) {
  const clean = html.replace(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>|<!--[^]*?-->|[<>]/gi, (found, slash?: string, name?: string) => {
    if (found === "<") return "&lt;";
    if (found === ">") return "&gt;";
    const tag = SAME[name?.toLowerCase() ?? ""] ?? name?.toLowerCase() ?? "";
    return !KEEP.has(tag) || (tag === "br" && slash) ? "" : `<${slash}${tag}>`;
  });
  return clean.replace(/<[^>]*>|&nbsp;|\s/g, "") ? clean.trim() : "";
}
