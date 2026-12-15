export type SpotifyMoodId =
  | "medieval-euro"
  | "grand-strategy"
  | "fantasy-adventure"
  | "scifi-cosmos"
  | "cozy-tavern";

export interface SpotifyMoodPreset {
  id: SpotifyMoodId;
  label: string;
  description: string;
  playlistId: string;
  playlistTitle: string;
}

export interface SpotifyRecommendation {
  mood: SpotifyMoodPreset;
  playlistUrl: string;
  embedUrl: string;
  searchUrl: string;
  searchLabel: string;
}

export interface GameMusicContext {
  name: string;
  chineseName?: string;
  mechanics?: string[];
  playFeel?: string[];
  complexity?: number;
}

/**
 * Curated public Spotify ambient/soundtrack playlists (zero API key, $0 cost).
 * Mobile users tapping `playlistUrl` open the native Spotify App directly.
 */
export const SPOTIFY_MOOD_PRESETS: Record<SpotifyMoodId, SpotifyMoodPreset> = {
  "medieval-euro": {
    id: "medieval-euro",
    label: "歐式中古 · 專注策略",
    description: "古典深沉弦樂與室內古樂，適合歐式資源經營與深度思考。",
    playlistId: "37i9dQZF1DX17GkScaAekA",
    playlistTitle: "Dark Academia Classical",
  },
  "grand-strategy": {
    id: "grand-strategy",
    label: "史詩重策 · 交響張力",
    description: "經典管弦與交響樂章，襯托高互動與長局重策對決。",
    playlistId: "37i9dQZF1DWWEJlAGA9gs0",
    playlistTitle: "Classical Essentials",
  },
  "fantasy-adventure": {
    id: "fantasy-adventure",
    label: "奇幻冒險 · 地城探索",
    description: "遊戲原聲帶與奇幻配樂，適合劇本探索與角色冒險。",
    playlistId: "37i9dQZF1DXdfOcg1fm0VG",
    playlistTitle: "Video Game Soundtracks",
  },
  "scifi-cosmos": {
    id: "scifi-cosmos",
    label: "星際探索 · 科幻氛圍",
    description: "深邃合成器與太空氛圍配樂，適合星際殖民與未來題材。",
    playlistId: "37i9dQZF1DX1n9whBbBKoL",
    playlistTitle: "Floating Through Space",
  },
  "cozy-tavern": {
    id: "cozy-tavern",
    label: "輕鬆酒館 · 歡樂聚會",
    description: "輕快爵士與咖啡酒館原聲，適合暖場小品與家庭聚會。",
    playlistId: "37i9dQZF1DX0SM0LYsmbMT",
    playlistTitle: "Jazz Vibes",
  },
};

const SCIFI_KEYWORDS = [
  "mars",
  "space",
  "galaxy",
  "eclipse",
  "dune",
  "cosmos",
  "star",
  "evacuation",
  "terraforming",
  "星際",
  "火星",
  "太空",
  "宇宙",
  "科幻",
  "沙丘",
];

const FANTASY_KEYWORDS = [
  "gloomhaven",
  "spirit",
  "mage",
  "dungeon",
  "dragon",
  "root",
  "everdell",
  "arkham",
  "eldritch",
  "奇幻",
  "冒險",
  "地城",
  "魔法",
  "精靈",
  "合作",
  "劇本",
];

const GRAND_STRATEGY_KEYWORDS = [
  "area control",
  "war",
  "hegemony",
  "twilight",
  "brass",
  "imperial",
  "區域控制",
  "戰爭",
  "衝突",
  "政治",
  "對抗",
];

export function selectSpotifyMood(game: GameMusicContext): SpotifyMoodPreset {
  const haystack = [
    game.name,
    game.chineseName ?? "",
    ...(game.mechanics ?? []),
    ...(game.playFeel ?? []),
  ]
    .join(" ")
    .toLowerCase();

  if (SCIFI_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return SPOTIFY_MOOD_PRESETS["scifi-cosmos"];
  }
  if (FANTASY_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return SPOTIFY_MOOD_PRESETS["fantasy-adventure"];
  }
  if (
    (game.complexity ?? 0) >= 3.6 ||
    GRAND_STRATEGY_KEYWORDS.some((kw) => haystack.includes(kw))
  ) {
    return SPOTIFY_MOOD_PRESETS["grand-strategy"];
  }
  if ((game.complexity ?? 0) > 0 && (game.complexity ?? 0) <= 2.3) {
    return SPOTIFY_MOOD_PRESETS["cozy-tavern"];
  }
  return SPOTIFY_MOOD_PRESETS["medieval-euro"];
}

export function buildSpotifyRecommendation(
  game: GameMusicContext
): SpotifyRecommendation {
  const mood = selectSpotifyMood(game);
  const displayName = game.chineseName?.trim() || game.name;
  const searchQuery = `${game.name.trim()} board game soundtrack`;

  return {
    mood,
    playlistUrl: `https://open.spotify.com/playlist/${mood.playlistId}`,
    embedUrl: `https://open.spotify.com/embed/playlist/${mood.playlistId}?utm_source=generator&theme=0`,
    searchUrl: `https://open.spotify.com/search/${encodeURIComponent(searchQuery)}`,
    searchLabel: `搜尋《${displayName}》配樂`,
  };
}
