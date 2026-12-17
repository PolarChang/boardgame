export interface BggGame {
  bggId: number;
  name: string;
  image: string;
  minPlayers: number;
  maxPlayers: number;
  bestPlayers: string;
  playTime: number;
  weight: number;
  rating: number;
}

export interface NotionGame {
  pageId: string;
  collectionRevision?: string;
  bggId: number;
  name: string;
  chineseName?: string;
  designer?: string;
  publisher?: string;
  comment?: string;
  type?: 'Base' | 'Expansion';
  ownership?: 'Owned' | 'Played Elsewhere';
  image: string;
  minPlayers: number;
  maxPlayers: number;
  bestPlayers: string;
  recommendationSource?: string;
  playTime: number;
  complexity: number;
  rating: number;
  playCount: number;
  lastPlayedDate?: string;
  bggLink: string;
  /** Score field labels configured in Notion (multi-select). If empty/undefined, use legacy single score. */
  mechanics?: string[];
  playFeel?: string[];
  description?: string;
  scoreFields?: string[];
  /** Victory condition labels configured in Notion (multi-select). e.g. ["⚔️ 軍事壓制", "🔬 科技壟斷", "🏛️ 民用比分"] */
  victoryConditions?: string[];

}

export interface Player {
  id: string;
  name: string;
}

export interface PlayRecord {
  id: string;
  date: string;
  gameId: string;
  players: Player[];
  scores: string;
}

/** A player in the local player library */
export interface SavedPlayer {
  id: string;
  name: string;
}

/** A single score entry for a player – supports multiple named score fields */
export interface PlayerScoreEntry {
  label: string;    // e.g. "建設分", "動物分", "總分"
  value: number;
}

export interface PlayLogPlayer {
  playerId?: string;
  scoreRecorded?: boolean;
  name: string;
  /** Legacy single score – kept for backward compatibility */
  score: number;
  /** New multi-score fields – e.g. [{ label: "建設分", value: 42 }, { label: "動物分", value: 18 }] */
  scores?: PlayerScoreEntry[];
  factionOrColor?: string;
  /** Victory condition for this player, e.g. "⚔️ 軍事壓制" */
  victoryCondition?: string;
  isWinner: boolean;
}

export interface PlayLog {
  id: string;
  clientRecordId?: string;
  gameId: string;
  gameName: string;
  date: string;
  location?: string;
  durationMinutes: number;
  players: PlayLogPlayer[];
  endgamePhotoUrl?: string;
  notes?: string;
  nextSessionReminder?: string;
  /** Top-level victory condition (how the game ended), e.g. "⚔️ 軍事壓制" */
  victoryCondition?: string;
}

export type CollectionSortBy =
  | "rating_desc"
  | "weight_desc"
  | "weight_asc"
  | "playtime_asc"
  | "name_asc"
  | "least_played";

export interface SmartFilterTag {
  id: string;
  label: string;
  icon: string;
  description: string;
  filterFn: (game: NotionGame) => boolean;
  applyFilters: () => { minWeight: number; maxWeight?: number; maxPlayTime: number };
}

/** Configuration for which score fields a game expects */
export interface GameScoreConfig {
  gameName: string;
  /** Optional list of victory conditions for this game. Empty/undefined = not used. */
  victoryConditions?: string[];

  /** Ordered list of score field labels. Empty array = use legacy single score. */
  scoreFields: string[];
}
