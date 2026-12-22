import { BggIdentityError, fetchBuyBgg } from "./analyzer-buy-bgg";
import type { AnalyzerGame } from "./collection-analyzer";

const minute = 60_000;
const cache = new Map<number, { game: AnalyzerGame; expires: number }>();
const inFlight = new Map<number, Promise<AnalyzerGame | null>>();
const starts: number[] = [];
let cooldownUntil = 0;

function configuredToken() {
  const dedicated = process.env.BGG_XML_API_TOKEN?.trim();
  return dedicated || /^Bearer\s+(\S+)$/i.exec(process.env.BGG_AUTH_VALUE?.trim() ?? "")?.[1];
}

export async function loadBuyCandidate(id: number): Promise<AnalyzerGame | null> {
  if (!Number.isSafeInteger(id) || id < 1 || id === 280885) return null;
  const now = Date.now();
  const cached = cache.get(id);
  if (cached && cached.expires > now) return cached.game;
  if (cached) cache.delete(id);
  const pending = inFlight.get(id);
  if (pending) return pending;
  const token = configuredToken();
  if (!token || now < cooldownUntil) return null;
  while (starts.length && starts[0] <= now - minute) starts.shift();
  if (starts.length >= 6) return null;
  starts.push(now);
  const promise = fetchBuyBgg(id, token).then(game => {
    if (cache.size >= 64) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
    cache.set(id, { game, expires: Date.now() + 60 * minute });
    return game;
  }).catch(error => {
    // A nonexistent or non-base title is not a provider outage.
    if (!(error instanceof BggIdentityError)) cooldownUntil = Date.now() + minute;
    return null;
  }).finally(() => { inFlight.delete(id); });
  inFlight.set(id, promise);
  return promise;
}
