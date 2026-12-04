import type { PlayLog, PlayLogPlayer } from "./types";

export interface PlayerHistoryEntry {
  log: PlayLog;
  player: PlayLogPlayer;
}

interface PlayerHistoryProfile {
  key: string;
  name: string;
  entries: PlayerHistoryEntry[];
}

function nameKey(name: string) {
  return name.trim().toLocaleLowerCase();
}

export function buildPlayerHistory(logs: PlayLog[]) {
  const idsByName = new Map<string, Set<string>>();
  const ambiguousNames = new Set<string>();
  for (const log of logs) {
    const seen = new Set<string>();
    for (const player of log.players) {
      const name = nameKey(player.name);
      if (seen.has(name)) ambiguousNames.add(name);
      seen.add(name);
      if (player.playerId) {
        const ids = idsByName.get(name) ?? new Set<string>();
        ids.add(player.playerId);
        idsByName.set(name, ids);
      }
    }
  }

  const profiles = new Map<string, PlayerHistoryProfile>();
  const keysByLog = new Map<string, string[]>();
  for (const log of logs) {
    const keys = log.players.map((player, index) => {
      const name = nameKey(player.name);
      if (!name) return "";
      const ids = idsByName.get(name);
      const ambiguous = ambiguousNames.has(name) || (ids?.size ?? 0) > 1;
      const id = player.playerId || (!ambiguous && ids?.values().next().value);
      const key = id ? `id:${id}` : ambiguous ? `entry:${JSON.stringify([log.id, index])}` : `name:${name}`;
      const profile = profiles.get(key) ?? { key, name: player.name.trim(), entries: [] };
      if (profile.entries.at(-1)?.log.id !== log.id) profile.entries.push({ log, player });
      profiles.set(key, profile);
      return key;
    });
    keysByLog.set(log.id, keys);
  }
  return { profiles: [...profiles.values()], keysByLog };
}

export function groupPlayerGames(entries: PlayerHistoryEntry[]) {
  const games = new Map<string, { key: string; name: string; entries: PlayerHistoryEntry[] }>();
  for (const entry of entries) {
    const { gameId, gameName } = entry.log;
    const key = gameId ? `id:${gameId}` : `name:${nameKey(gameName)}`;
    const game = games.get(key) ?? { key, name: gameName, entries: [] };
    game.entries.push(entry);
    games.set(key, game);
  }
  return [...games.values()];
}
