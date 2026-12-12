/**
 * Pure helpers for ergonomic controlled numeric inputs that allow clearing
 * the field completely (or typing a leading "-") before entering a new number.
 */

export interface ParseNumericOptions {
  allowNegative?: boolean;
}

export interface FinalizeNumericOptions extends ParseNumericOptions {
  fallback: number;
  min?: number;
  max?: number;
}

/**
 * Check whether a draft string is an acceptable in-progress numeric input.
 */
export function isValidNumericDraft(raw: string, options: ParseNumericOptions = {}): boolean {
  const { allowNegative = true } = options;
  const trimmed = raw.trim();
  if (trimmed === "") return true;
  if (allowNegative && trimmed === "-") return true;
  return allowNegative ? /^-?\d+$/.test(trimmed) : /^\d+$/.test(trimmed);
}

/**
 * Parse a draft string into an integer if complete, or return null while empty/intermediate.
 */
export function parseNumericDraft(raw: string, options: ParseNumericOptions = {}): number | null {
  const { allowNegative = true } = options;
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "-") return null;
  const pattern = allowNegative ? /^-?\d+$/ : /^\d+$/;
  if (!pattern.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Finalize a draft string on blur or submit, applying fallback and min/max clamping.
 */
export function finalizeNumericDraft(raw: string, options: FinalizeNumericOptions): number {
  const parsed = parseNumericDraft(raw, { allowNegative: options.allowNegative });
  let next = parsed ?? options.fallback;
  if (typeof options.min === "number" && next < options.min) {
    next = options.min;
  }
  if (typeof options.max === "number" && next > options.max) {
    next = options.max;
  }
  return next;
}

/**
 * Step a numeric draft by `delta` (e.g., +1 on ArrowUp, -1 on ArrowDown),
 * respecting min/max bounds and starting from `fallback` when empty/intermediate.
 */
export function stepNumericDraft(
  raw: string,
  delta: number,
  options: FinalizeNumericOptions
): number {
  const base = parseNumericDraft(raw, { allowNegative: options.allowNegative });
  let next = (base ?? options.fallback) + delta;
  if (options.allowNegative === false && next < 0) {
    next = 0;
  }
  if (typeof options.min === "number" && next < options.min) {
    next = options.min;
  }
  if (typeof options.max === "number" && next > options.max) {
    next = options.max;
  }
  return next;
}
