const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  quot: '"',
  lt: "<",
  gt: ">",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

/**
 * Safely decode common HTML entities (named, decimal, hex) to plain text.
 * Never interprets or injects HTML; intended for React plain-text rendering.
 */
export function decodeHtmlEntities(input: string | null | undefined): string {
  if (!input) return "";
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const cp = Number.parseInt(entity.slice(2), 16);
      if (Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      return match;
    }
    if (entity.startsWith("#")) {
      const cp = Number.parseInt(entity.slice(1), 10);
      if (Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      return match;
    }
    const mapped = NAMED_HTML_ENTITIES[entity.toLowerCase()];
    return mapped ?? match;
  });
}

/**
 * Format BGG complexity/weight consistently to 1 decimal place for display.
 * Missing, non-positive, or non-finite values return the fallback (never "0" or "NaN").
 */
export function formatComplexity(
  complexity: number | null | undefined,
  fallback = "待補"
): string {
  if (typeof complexity !== "number" || !Number.isFinite(complexity) || complexity <= 0) {
    return fallback;
  }
  return complexity.toFixed(1);
}

export interface ValidBestPlayers {
  numbers: number[];
  plusFrom: number | null;
}

/**
 * Parse and validate `bestPlayers` against the game's playable player range `[minPlayers, maxPlayers]`.
 * - Drops non-numeric, non-positive, or out-of-range values.
 * - Returns `null` when input is blank or no valid values remain.
 */
export function parseValidBestPlayers(
  raw: string | undefined,
  minPlayers?: number,
  maxPlayers?: number
): ValidBestPlayers | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;

  const hasRange =
    typeof minPlayers === "number" &&
    typeof maxPlayers === "number" &&
    Number.isFinite(minPlayers) &&
    Number.isFinite(maxPlayers) &&
    minPlayers > 0 &&
    maxPlayers >= minPlayers;

  const numbers = new Set<number>();
  let plusFrom: number | null = null;

  for (const part of trimmed.split(/[,、]/)) {
    const token = part.trim();
    if (!token) continue;

    const plusMatch = /^(\d+)\+$/.exec(token);
    if (plusMatch) {
      const base = Number(plusMatch[1]);
      if (!Number.isInteger(base) || base < 1) continue;
      if (hasRange) {
        if (base > maxPlayers!) continue;
        const effectiveBase = Math.max(base, minPlayers!);
        if (effectiveBase === maxPlayers!) {
          numbers.add(effectiveBase);
        } else {
          plusFrom = plusFrom === null ? effectiveBase : Math.min(plusFrom, effectiveBase);
        }
      } else {
        plusFrom = plusFrom === null ? base : Math.min(plusFrom, base);
      }
      continue;
    }

    const rangeMatch = /^(\d+)\s*[-–]\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const low = Number(rangeMatch[1]);
      const high = Number(rangeMatch[2]);
      if (!Number.isInteger(low) || !Number.isInteger(high) || low < 1 || high < low) continue;
      const start = hasRange ? Math.max(low, minPlayers!) : low;
      const end = hasRange ? Math.min(high, maxPlayers!) : Math.min(high, 99);
      if (start > end) continue;
      for (let n = start; n <= end; n += 1) {
        numbers.add(n);
      }
      continue;
    }

    const singleMatch = /^(\d+)$/.exec(token);
    if (singleMatch) {
      const n = Number(singleMatch[1]);
      if (!Number.isInteger(n) || n < 1) continue;
      if (hasRange && (n < minPlayers! || n > maxPlayers!)) continue;
      numbers.add(n);
    }
  }

  const sorted = Array.from(numbers)
    .filter((n) => plusFrom === null || n < plusFrom)
    .sort((a, b) => a - b);

  if (sorted.length === 0 && plusFrom === null) {
    return null;
  }

  return { numbers: sorted, plusFrom };
}

/**
 * Format validated `bestPlayers` for badge display (e.g. "2–4人", "2、4人", "1人", "5+人").
 * Returns `null` when blank, invalid, or completely out of the playable range.
 */
export function formatBestPlayers(
  raw: string | undefined,
  minPlayers?: number,
  maxPlayers?: number
): string | null {
  const parsed = parseValidBestPlayers(raw, minPlayers, maxPlayers);
  if (!parsed) return null;

  const { numbers, plusFrom } = parsed;
  const parts: string[] = [];

  if (numbers.length > 0) {
    const isConsecutive =
      numbers.length > 1 && numbers.every((n, i, arr) => i === 0 || n === arr[i - 1] + 1);
    if (isConsecutive) {
      parts.push(`${numbers[0]}–${numbers[numbers.length - 1]}`);
    } else {
      parts.push(numbers.join("、"));
    }
  }

  if (plusFrom !== null) {
    parts.push(`${plusFrom}+`);
  }

  if (parts.length === 0) return null;
  return `${parts.join("、")}人`;
}
