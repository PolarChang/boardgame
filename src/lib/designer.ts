/**
 * Split a Notion/BGG designer string (e.g. "Alexander Pfister, Viktor Kobilke" or "A、B")
 * into trimmed, deduplicated designer names.
 */
export function parseDesigners(raw?: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,，、;；]/)) {
    const name = part.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    result.push(name);
  }
  return result;
}
