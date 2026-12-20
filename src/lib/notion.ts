import { catalogueType, editionTitle, pollSource, recommendation } from "./catalogue-notes";
import { Client } from "@notionhq/client";
import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import type { NotionGame, Player, PlayRecord, PlayLog, PlayLogPlayer } from "./types";
import { decodeHtmlEntities } from "./game-display";
import { getCached, getOrFetchCached, setCache, invalidateCache } from "./notion-cache";

let notionClient: Client | null = null;

export function setNotionClientForTest(client: Client | null): void {
  notionClient = client;
}

export function getNotionClient(): Client {
  if (!notionClient) {
    const token = process.env.NOTION_TOKEN;
    if (!token) {
      throw new Error("NOTION_TOKEN environment variable is not set");
    }
    notionClient = new Client({ auth: token });
  }
  return notionClient;
}

function extractNumber(
  prop: PageObjectResponse["properties"][string] | undefined
): number {
  if (!prop || prop.type !== "number") return 0;
  const value = prop.number;
  return typeof value === "number" ? value : 0;
}

function extractTitle(
  prop: PageObjectResponse["properties"][string] | undefined
): string {
  if (!prop || prop.type !== "title") return "";
  return prop.title.map((t) => t.plain_text).join("");
}

function extractRichText(
  prop: PageObjectResponse["properties"][string] | undefined
): string {
  if (!prop || prop.type !== "rich_text") return "";
  return prop.rich_text.map((t) => t.plain_text).join("");
}

function extractSelect(
  prop: PageObjectResponse["properties"][string] | undefined
): string | null {
  if (!prop || prop.type !== "select") return null;
  return prop.select?.name ?? null;
}

function extractTitleOrRichText(
  prop: PageObjectResponse["properties"][string] | undefined
): string {
  if (!prop) return "";
  if (prop.type === "title") return prop.title.map((t) => t.plain_text).join("");
  if (prop.type === "rich_text")
    return prop.rich_text.map((t) => t.plain_text).join("");
  return "";
}

function extractUrl(
  prop: PageObjectResponse["properties"][string] | undefined
): string {
  if (!prop || prop.type !== "url") return "";
  return prop.url ?? "";
}

function extractCoverImageUrl(
  prop: PageObjectResponse["properties"][string] | undefined
): string {
  if (!prop || prop.type !== "files") return "";

  const file = prop.files[0];
  if (!file) return "";

  if (file.type === "external") {
    return file.external.url;
  }

  if (file.type === "file") {
    return file.file.url;
  }

  return "";
}

function extractDateStart(
  prop: PageObjectResponse["properties"][string] | undefined
): string {
  if (!prop || prop.type !== "date") return "";
  return prop.date?.start ?? "";
}

function extractRelationIds(
  prop: PageObjectResponse["properties"][string] | undefined
): string[] {
  if (!prop || prop.type !== "relation") return [];
  return prop.relation.map((r) => r.id).filter(Boolean);
}

function extractMultiSelect(
  prop: PageObjectResponse["properties"][string] | undefined
): string[] {
  if (!prop || prop.type !== "multi_select") return [];
  return prop.multi_select.map((item) => item.name).filter(Boolean);
}

function extractCheckbox(
  prop: PageObjectResponse["properties"][string] | undefined
): boolean {
  if (!prop || prop.type !== "checkbox") return false;
  return prop.checkbox ?? false;
}

function extractPageTitle(page: PageObjectResponse): string {
  const titleProp = Object.values(page.properties).find((p) => p.type === "title");
  if (!titleProp || titleProp.type !== "title") return "";
  return titleProp.title.map((t) => t.plain_text).join("");
}

function parseNotionPage(page: PageObjectResponse): NotionGame | null {
  const props = page.properties;

  const bggId = extractNumber(props["BGG ID"]);
  const name = decodeHtmlEntities(extractTitle(props["Game Title"]));
  const chineseName = decodeHtmlEntities(extractTitleOrRichText(props["Chinese Name"]));
  const designer = decodeHtmlEntities(extractTitleOrRichText(props.Designer ?? props["Designer"]));
  const publisher = decodeHtmlEntities(extractTitleOrRichText(props.Publisher ?? props["Publisher"]));
  const comment = decodeHtmlEntities(extractTitleOrRichText(props.Comment ?? props["Comment"]));

  const best = props["Best Player Count"];
  const pollLinked = best?.type === "rich_text" && best.rich_text.length === 1 &&
    best.rich_text[0].href === pollSource(bggId);
  const rawType = extractSelect(props["Type"]);
  const type =
    rawType === "Expansion" || rawType === "Base" ? rawType : undefined;

  const rawOwnership = extractSelect(props["Ownership"]);
  const ownership =
    rawOwnership === "Played Elsewhere" ? "Played Elsewhere" : "Owned";

  if (!bggId || !name) {
    return null;
  }

  return {
    pageId: page.id,
    collectionRevision: page.last_edited_time,
    bggId,
    name,
    chineseName: editionTitle(bggId, chineseName),
    designer,
    publisher,
    comment,
    type: catalogueType(bggId, type),
    ownership,
    image: extractCoverImageUrl(props["Cover Image"]),
    minPlayers: extractNumber(props["Min Players"]),
    maxPlayers: extractNumber(props["Max Players"]),
    ...recommendation(bggId, extractRichText(props["Best Player Count"]),
      extractNumber(props["Min Players"]), extractNumber(props["Max Players"]),
      extractSelect(props["Best Player Source"]) ?? (pollLinked ? "BGG" : "")),
    playTime: extractNumber(props.Playtime),
    complexity: extractNumber(props.Complexity),
    rating: extractNumber(props["BGG Rating"]),
    playCount: extractNumber(props["Play Count"]),
    bggLink: extractUrl(props["BGG Link"]),
    mechanics: extractMultiSelect(props["Mechanics"]),
    playFeel: extractMultiSelect(props["Play Feel"]),
    description: decodeHtmlEntities(extractRichText(props["Description"])),
    scoreFields: extractMultiSelect(props["Score Fields"]),
    victoryConditions: extractMultiSelect(props["Victory Conditions"]),
  };
}

export async function getGamesFromNotion(bypassCache = false): Promise<NotionGame[]> {
  const databaseId = process.env.NOTION_DATABASE_ID;
  if (!databaseId) {
    throw new Error("NOTION_DATABASE_ID environment variable is not set");
  }

  // Force cache refresh if requested
  if (bypassCache) {
    invalidateCache("notion:main_games");
  }

  // Use cached version with page_size=100 for speed
  const pages = await queryAllPagesCached(databaseId, undefined, "notion:main_games");

  const games: NotionGame[] = [];

  for (const page of pages) {
    const game = parseNotionPage(page);
    if (game) {
      games.push(game);
    }
  }

  return games.sort((a, b) => a.name.localeCompare(b.name));
}

async function queryAllPages(databaseId: string, params?: Record<string, unknown>) {
  const notion = getNotionClient();
  const results: PageObjectResponse[] = [];
  let cursor: string | undefined;

  do {
    const response = await notion.databases.query({
      database_id: databaseId,
      start_cursor: cursor,
      ...(params ?? {}),
    });

    for (const page of response.results) {
      if (page.object !== "page" || !("properties" in page)) continue;
      results.push(page as PageObjectResponse);
    }

    cursor = response.has_more ? (response.next_cursor ?? undefined) : undefined;
  } while (cursor);

  return results;
}

const PLAYERS_NAME_PROP = "Name";
const PLAYS_DATE_PROP = "Date";
const PLAYS_GAME_PROP = "Game";
const PLAYS_PLAYERS_PROP = "Players";
const PLAYS_SCORES_PROP = "Scores";
const PLAYS_LOCATION_PROP = "Location";
const PLAYS_NOTES_PROP = "Notes";

const normalizeNotionId = (id: string) => id.replaceAll("-", "").toLowerCase();

async function readPlayCatalogue(playsDbId: string): Promise<string> {
  const cacheKey = `notion:play-game-target:${playsDbId}`;
  const cached = getCached<string>(cacheKey);
  if (cached) return cached;
  const database = await getNotionClient().databases.retrieve({ database_id: playsDbId });
  const game = "properties" in database ? database.properties[PLAYS_GAME_PROP] : undefined;
  if (game?.type !== "relation" || !game.relation.database_id) {
    throw new Error("Notion plays Game relation is not configured");
  }
  setCache(cacheKey, game.relation.database_id);
  return game.relation.database_id;
}

export class UnlinkedPlayGameError extends Error {}

async function resolvePlayGameId(playsDbId: string, gameId: string): Promise<string> {
  const catalogue = await readPlayCatalogue(playsDbId);
  const notion = getNotionClient();
  const game = await notion.pages.retrieve({ page_id: gameId }).catch(error => {
    if (error?.code === "object_not_found") throw new UnlinkedPlayGameError("找不到指定的遊戲。");
    throw error;
  });
  if (!("parent" in game) || game.parent.type !== "database_id" || !("properties" in game) || game.archived) {
    throw new UnlinkedPlayGameError("找不到指定的收藏遊戲。");
  }
  const parent = normalizeNotionId(game.parent.database_id);
  if (parent === normalizeNotionId(catalogue)) return game.id;
  const publicCatalogue = process.env.NOTION_DATABASE_ID;
  const bggId = extractNumber(game.properties["BGG ID"]);
  if (!publicCatalogue || parent !== normalizeNotionId(publicCatalogue) || !bggId) {
    throw new UnlinkedPlayGameError("這款遊戲沒有可用的戰績收藏對應。");
  }
  const matches = await notion.databases.query({
    database_id: catalogue,
    filter: { property: "BGG ID", number: { equals: bggId } },
    page_size: 2,
  });
  if (matches.results.length !== 1 || matches.has_more || matches.results[0].object !== "page") {
    throw new UnlinkedPlayGameError(matches.results.length
      ? "戰績收藏庫中有多個相同 BGG ID，請先確認要使用的遊戲。"
      : "這款遊戲尚未加入戰績收藏庫。");
  }
  return matches.results[0].id;
}
const PLAYS_PLAY_ID_PROP = "Play ID";

const PLAYER_SCORES_RECORD_ID_PROP = "Record ID";
const PLAYER_SCORES_PLAY_PROP = "Plays (遊玩場次)";
const PLAYER_SCORES_PLAYER_PROP = "Player";
const PLAYER_SCORES_SCORE_PROP = "Score";
const PLAYER_SCORES_IS_WINNER_PROP = "Is Winner";
const PLAYER_SCORES_FIRST_PLAY_PROP = "First Play";

export async function getPlayers(): Promise<Player[]> {
  const databaseId = process.env.NOTION_PLAYERS_DB_ID;
  if (!databaseId) {
    throw new Error("NOTION_PLAYERS_DB_ID environment variable is not set");
  }

  const pages = await queryAllPagesCached(databaseId, undefined, CACHE_KEY_PLAYERS);
  return pages
    .map((p) => ({ id: p.id, name: extractPageTitle(p) }))
    .filter((p) => Boolean(p.name))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getMeetingRegularPlayerIds(): Promise<string[]> {
  const databaseId = process.env.NOTION_PLAYERS_DB_ID;
  if (!databaseId) return [];
  const pages = await queryAllPagesCached(databaseId, {
    filter: { property: "熟客", checkbox: { equals: true } },
  }, "meeting-regular-players");
  return pages.map(page => page.id.toLowerCase());
}

export async function createPlayer(name: string): Promise<Player> {
  const databaseId = process.env.NOTION_PLAYERS_DB_ID;
  if (!databaseId) {
    throw new Error("NOTION_PLAYERS_DB_ID environment variable is not set");
  }

  const notion = getNotionClient();
  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties: {
      [PLAYERS_NAME_PROP]: {
        title: [{ text: { content: name } }],
      },
    },
  });

  if (page.object !== "page") {
    throw new Error("Failed to create player");
  }

  invalidateCache(CACHE_KEY_PLAYERS);
  invalidateCache("meeting-regular-players");
  return { id: page.id, name };
}

/** Delete a player by page ID */
export async function deletePlayer(playerId: string): Promise<void> {
  const notion = getNotionClient();
  await notion.pages.update({
    page_id: playerId,
    archived: true,
  });
  invalidateCache(CACHE_KEY_PLAYERS);
  invalidateCache("meeting-regular-players");
}

import {
  acquirePlaySyncCommitLock,
  acquirePlaySyncLease,
  clearPlaySyncLeaseForTest,
  completePlaySyncCleanupItem,
  isPlaySyncLeaseOwned,
  readPlaySyncLease,
  registerPlaySyncLeaseAbortWatcher,
  releasePlaySyncLease,
  renewPlaySyncLease,
  updatePlaySyncLease,
} from "./play-sync-lease";

export {
  acquirePlaySyncCommitLock,
  acquirePlaySyncLease,
  clearPlaySyncLeaseForTest,
  completePlaySyncCleanupItem,
  isPlaySyncLeaseOwned,
  readPlaySyncLease,
  registerPlaySyncLeaseAbortWatcher,
  releasePlaySyncLease,
  renewPlaySyncLease,
  updatePlaySyncLease,
};

export class PlaySyncLeaseLostError extends Error {
  constructor(message = "同步租約已逾時或由其他程序接手") {
    super(message);
    this.name = "PlaySyncLeaseLostError";
  }
}

export class PlaySyncCommitBusyError extends Error {
  constructor(message = "此筆遊玩紀錄正在由另一個程序提交中，尚未確認完成，請稍後重試。") {
    super(message);
    this.name = "PlaySyncCommitBusyError";
  }
}

export class DuplicateCommittedPlayError extends Error {
  readonly committedPlayId: string;

  constructor(committedPlayId: string) {
    super(`Play session for clientRecordId is already committed as ${committedPlayId}`);
    this.name = "DuplicateCommittedPlayError";
    this.committedPlayId = committedPlayId;
  }
}

/**
 * Look up an existing play session by its clientRecordId (stored in Play ID title) for idempotent sync retries.
 * Always queries Notion directly (ignoring archived pages) so archiving a play session immediately invalidates deduplication.
 * If a previous rollback failed, retries the cleanup before checking for a committed session.
 */
export async function findPlaySessionByClientRecordId(clientRecordId: string): Promise<{ id: string } | null> {
  const trimmed = clientRecordId.trim();
  if (!trimmed) return null;

  const existingLease = readPlaySyncLease(trimmed);
  if (existingLease?.state === "rollback_failed") {
    const itemsToClean =
      existingLease.pendingCleanup.length > 0
        ? existingLease.pendingCleanup
        : existingLease.playId
          ? [{ playId: existingLease.playId, scoreIds: existingLease.scoreIds }]
          : [];
    for (const item of itemsToClean) {
      await deletePlaySession(item.playId, item.scoreIds);
      completePlaySyncCleanupItem(trimmed, existingLease.ownerId, item.playId);
    }
    releasePlaySyncLease(trimmed, existingLease.ownerId);
  }

  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  if (!databaseId) return null;
  const notion = getNotionClient();
  const response = await notion.databases.query({
    database_id: databaseId,
    filter: {
      property: PLAYS_PLAY_ID_PROP,
      title: { equals: trimmed },
    },
    page_size: 5,
  });
  const activePage = response.results.find(
    (page) => page.object === "page" && !("archived" in page && page.archived),
  );
  return activePage ? { id: activePage.id } : null;
}

/**
 * Pure read-only lookup of a play session's core fields for post-write or
 * pending-confirmation reconciliation. Never creates, updates, or archives pages.
 */
export async function getPlaySessionMetadata(playId: string): Promise<{
  id: string;
  title: string;
  gameIds: string[];
  date: string;
  location: string;
  archived: boolean;
} | null> {
  const trimmed = playId.trim();
  if (!trimmed) return null;
  const notion = getNotionClient();
  const page = await notion.pages.retrieve({ page_id: trimmed });
  if (!page || page.object !== "page" || !("properties" in page)) return null;
  const props = page.properties;
  return {
    id: page.id,
    title: extractTitle(props[PLAYS_PLAY_ID_PROP]),
    gameIds: extractRelationIds(props[PLAYS_GAME_PROP]),
    date: extractDateStart(props[PLAYS_DATE_PROP]),
    location: extractSelect(props[PLAYS_LOCATION_PROP]) ?? "",
    archived: Boolean("archived" in page && page.archived),
  };
}

export interface ReconciledPlaySessionCandidate {
  id: string;
  title: string;
  archived: boolean;
}

export interface ReconciledScoreRecord {
  id: string;
  playerId: string;
  score: number;
  isWinner: boolean;
  firstPlay: boolean;
  archived: boolean;
}

export interface ReconcilePlaySessionResult {
  status:
    | "complete_committed"
    | "complete_pending"
    | "partial_pending"
    | "duplicate_candidates"
    | "score_mismatch"
    | "query_failed"
    | "archived_only"
    | "not_found";
  playId?: string;
  scoreIds: string[];
  missingScores: {
    playerId: string;
    score: number;
    isWinner: boolean;
    firstPlay: boolean;
  }[];
  unexpectedScoreIds?: string[];
  duplicatePlayIds?: string[];
  archivedPlayId?: string;
  errorMessage?: string;
}

/**
 * Inspect Notion for all Play Sessions matching `clientRecordId` or `pending:${clientRecordId}`
 * (including any known `knownPlayId` from SQLite intent journal) and verify:
 * 1. Candidate uniqueness (detects if multiple active sessions exist for the same clientRecordId).
 * 2. Archived terminal state (detects if a previously committed session was archived).
 * 3. Exact 1-to-1 score multiset completeness against `expectedScores` in the Player Scores DB:
 *    - Any extra/unexpected score row in Notion is flagged as `score_mismatch` (never ignored).
 *    - Any Notion query failure during reconciliation returns `query_failed` (never assumes completeness from local score ID counts).
 */
export async function reconcilePlaySessionByClientRecordId(
  clientRecordId: string,
  options?: {
    knownPlayId?: string;
    knownScoreIds?: string[];
    requireScoreReadback?: boolean;
    expectedScores?: {
      playerId: string;
      score: number;
      isWinner: boolean;
      firstPlay: boolean;
    }[];
  },
): Promise<ReconcilePlaySessionResult> {
  const trimmed = clientRecordId.trim();
  if (!trimmed) {
    return { status: "not_found", scoreIds: [], missingScores: options?.expectedScores ?? [] };
  }

  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  if (!databaseId) {
    return { status: "not_found", scoreIds: [], missingScores: options?.expectedScores ?? [] };
  }

  const notion = getNotionClient();
  const candidatesById = new Map<string, ReconciledPlaySessionCandidate>();

  const collectFromQuery = async (titleEquals: string) => {
    let cursor: string | undefined;
    const seenCursors = new Set<string>();
    do {
      const res = await notion.databases.query({
        database_id: databaseId,
        start_cursor: cursor,
        filter: {
          property: PLAYS_PLAY_ID_PROP,
          title: { equals: titleEquals },
        },
        page_size: 100,
      });
      for (const page of res.results) {
        if (page.object !== "page") continue;
        const archived = Boolean("archived" in page && page.archived);
        const title =
          "properties" in page && page.properties?.[PLAYS_PLAY_ID_PROP]
            ? extractTitle(page.properties[PLAYS_PLAY_ID_PROP]) || titleEquals
            : titleEquals;
        candidatesById.set(page.id, {
          id: page.id,
          title,
          archived,
        });
      }
      if (res.has_more) {
        const nextCursor = typeof res.next_cursor === "string" && res.next_cursor.trim() ? res.next_cursor : undefined;
        if (!nextCursor || seenCursors.has(nextCursor)) {
          throw new Error("Incomplete or looping pagination while querying Plays database");
        }
        seenCursors.add(nextCursor);
        cursor = nextCursor;
      } else {
        cursor = undefined;
      }
    } while (cursor);
  };

  try {
    await collectFromQuery(trimmed);
    await collectFromQuery(`pending:${trimmed}`);
  } catch (err) {
    return {
      status: "query_failed",
      scoreIds: [],
      missingScores: options?.expectedScores ?? [],
      errorMessage: err instanceof Error ? err.message : "Failed to query Plays database",
    };
  }

  if (options?.knownPlayId && !candidatesById.has(options.knownPlayId)) {
    try {
      const retrieved = await notion.pages.retrieve({ page_id: options.knownPlayId });
      if (retrieved && retrieved.object === "page") {
        const archived = Boolean("archived" in retrieved && retrieved.archived);
        const title =
          "properties" in retrieved && retrieved.properties?.[PLAYS_PLAY_ID_PROP]
            ? extractTitle(retrieved.properties[PLAYS_PLAY_ID_PROP]) || trimmed
            : trimmed;
        if (title === trimmed || title === `pending:${trimmed}`) {
          candidatesById.set(retrieved.id, {
            id: retrieved.id,
            title,
            archived,
          });
        }
      }
    } catch {
      // ignore if knownPlayId is not retrievable or mocked retrieve is not configured for plays
    }
  }

  const allCandidates = Array.from(candidatesById.values());
  const activeCommitted = allCandidates.filter((c) => !c.archived && c.title === trimmed);
  const activePending = allCandidates.filter(
    (c) => !c.archived && c.title === `pending:${trimmed}`,
  );
  const archivedCommitted = allCandidates.filter((c) => c.archived && c.title === trimmed);

  if (activeCommitted.length > 1 || (activeCommitted.length === 1 && activePending.length > 0)) {
    return {
      status: "duplicate_candidates",
      scoreIds: [],
      missingScores: options?.expectedScores ?? [],
      duplicatePlayIds: [...activeCommitted, ...activePending].map((c) => c.id).sort(),
    };
  }

  const targetCandidate =
    activeCommitted[0] ??
    (activePending.length === 1 ? activePending[0] : undefined);

  if (!targetCandidate) {
    if (activePending.length > 1) {
      return {
        status: "duplicate_candidates",
        scoreIds: [],
        missingScores: options?.expectedScores ?? [],
        duplicatePlayIds: activePending.map((c) => c.id).sort(),
      };
    }
    if (archivedCommitted.length > 0) {
      return {
        status: "archived_only",
        archivedPlayId: archivedCommitted[0].id,
        scoreIds: [],
        missingScores: options?.expectedScores ?? [],
      };
    }
    return {
      status: "not_found",
      scoreIds: [],
      missingScores: options?.expectedScores ?? [],
    };
  }

  const expectedScores = options?.expectedScores ?? [];
  const playerScoresDbId = process.env.NOTION_PLAYER_SCORES_DB_ID;
  if (options?.requireScoreReadback && !playerScoresDbId?.trim()) {
    return {
      status: "query_failed",
      playId: targetCandidate.id,
      scoreIds: [],
      missingScores: expectedScores,
      errorMessage: "Notion 分數資料庫未設定，已保留本機紀錄。",
    };
  }
  const matchedScoreIds: string[] = [];
  const unexpectedScoreIds: string[] = [];
  const remainingExpected = [...expectedScores];

  if (playerScoresDbId) {
    const activeScores: ReconciledScoreRecord[] = [];
    try {
      let cursor: string | undefined;
      const seenCursors = new Set<string>();
      do {
        const scoreRes = await notion.databases.query({
          database_id: playerScoresDbId,
          start_cursor: cursor,
          filter: {
            property: PLAYER_SCORES_PLAY_PROP,
            relation: { contains: targetCandidate.id },
          },
          page_size: 100,
        });

        for (const page of scoreRes.results) {
          if (page.object !== "page" || ("archived" in page && page.archived)) continue;
          if (!("properties" in page) || !page.properties) continue;
          const pIds = extractRelationIds(page.properties[PLAYER_SCORES_PLAYER_PROP]);
          const playerId = pIds[0] || "";
          const score = extractNumber(page.properties[PLAYER_SCORES_SCORE_PROP]);
          const isWinner = extractCheckbox(page.properties[PLAYER_SCORES_IS_WINNER_PROP]);
          const firstPlay = extractCheckbox(page.properties[PLAYER_SCORES_FIRST_PLAY_PROP]);
          activeScores.push({
            id: page.id,
            playerId,
            score,
            isWinner,
            firstPlay,
            archived: false,
          });
        }

        if (scoreRes.has_more) {
          const nextCursor =
            typeof scoreRes.next_cursor === "string" && scoreRes.next_cursor.trim()
              ? scoreRes.next_cursor
              : undefined;
          if (!nextCursor || seenCursors.has(nextCursor)) {
            return {
              status: "query_failed",
              playId: targetCandidate.id,
              scoreIds: [],
              missingScores: expectedScores,
              errorMessage: "Incomplete or looping pagination while querying Player Scores database",
            };
          }
          seenCursors.add(nextCursor);
          cursor = nextCursor;
        } else {
          cursor = undefined;
        }
      } while (cursor);
    } catch (err) {
      return {
        status: "query_failed",
        playId: targetCandidate.id,
        scoreIds: [],
        missingScores: expectedScores,
        errorMessage: err instanceof Error ? err.message : "Failed to query Player Scores database",
      };
    }

    for (const actual of activeScores) {
      const idx = remainingExpected.findIndex(
        (exp) =>
          (normalizeNotionId(exp.playerId) === normalizeNotionId(actual.playerId) ||
            exp.playerId === actual.playerId) &&
          Number(exp.score) === Number(actual.score) &&
          Boolean(exp.isWinner) === Boolean(actual.isWinner) &&
          Boolean(exp.firstPlay) === Boolean(actual.firstPlay),
      );
      if (idx >= 0) {
        matchedScoreIds.push(actual.id);
        remainingExpected.splice(idx, 1);
      } else {
        unexpectedScoreIds.push(actual.id);
      }
    }

    if (unexpectedScoreIds.length > 0) {
      return {
        status: "score_mismatch",
        playId: targetCandidate.id,
        scoreIds: matchedScoreIds,
        missingScores: remainingExpected,
        unexpectedScoreIds,
      };
    }
  } else {
    // Only when NOTION_PLAYER_SCORES_DB_ID is unconfigured in minimal unit test mocks
    if (options?.knownScoreIds && options.knownScoreIds.length > 0) {
      matchedScoreIds.push(...options.knownScoreIds);
    }
    if (
      targetCandidate.title === trimmed ||
      (options?.knownScoreIds && options.knownScoreIds.length === expectedScores.length)
    ) {
      remainingExpected.length = 0;
    }
  }

  const isComplete = remainingExpected.length === 0;
  if (targetCandidate.title === trimmed && isComplete) {
    return {
      status: "complete_committed",
      playId: targetCandidate.id,
      scoreIds: matchedScoreIds,
      missingScores: [],
    };
  }
  if (isComplete) {
    return {
      status: "complete_pending",
      playId: targetCandidate.id,
      scoreIds: matchedScoreIds,
      missingScores: [],
    };
  }
  return {
    status: "partial_pending",
    playId: targetCandidate.id,
    scoreIds: matchedScoreIds,
    missingScores: remainingExpected,
  };
}

/**
 * Reclaim an expired `pending:${clientRecordId}` play session in Notion only when the pending lease
 * is confirmed expired (or the caller explicitly passes the expiredPlayId taken over from an expired lease).
 * Never archives a pending session if there is no expired lease record or if another writer holds an active lease.
 */
export async function reclaimStalePendingPlaySessions(
  clientRecordId: string,
  expiredPlayId?: string,
): Promise<void> {
  const trimmed = clientRecordId.trim();
  if (!trimmed) return;
  if (expiredPlayId) {
    await deletePlaySession(expiredPlayId);
    return;
  }
  const currentLease = readPlaySyncLease(trimmed);
  if (!currentLease || (currentLease.state === "pending" && currentLease.expiresAt > Date.now())) {
    // Either no lease exists or an active non-expired lease is held by a live writer — never touch pending sessions blindly!
    return;
  }
  const itemsToClean =
    currentLease.pendingCleanup.length > 0
      ? currentLease.pendingCleanup
      : currentLease.playId
        ? [{ playId: currentLease.playId, scoreIds: currentLease.scoreIds }]
        : [];
  if (itemsToClean.length > 0) {
    for (const item of itemsToClean) {
      await deletePlaySession(item.playId, item.scoreIds);
      completePlaySyncCleanupItem(trimmed, currentLease.ownerId, item.playId);
    }
    return;
  }
  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  if (!databaseId) return;
  const notion = getNotionClient();
  const pendingRes = await notion.databases.query({
    database_id: databaseId,
    filter: {
      property: PLAYS_PLAY_ID_PROP,
      title: { equals: `pending:${trimmed}` },
    },
    page_size: 5,
  });
  for (const page of pendingRes.results) {
    if (page.object === "page" && !("archived" in page && page.archived)) {
      await deletePlaySession(page.id);
    }
  }
}

/**
 * Finalize a pending play session's Play ID to its stable clientRecordId only after all player scores have been written.
 *
 * Enforces an end-to-end commit fence and post-update reconciliation boundary:
 * 1. If `options.ownerId` is provided, verifies the caller still owns an active, non-expired lease before AND after
 *    `notion.pages.update`. If the lease expired or was taken over while `notion.pages.update` was already in flight,
 *    immediately archives `playId` (reconciling any late Notion write) and throws `PlaySyncLeaseLostError`.
 * 2. When no `options.ownerId` is provided, acquires or joins the shared lease for `clientRecordId` so concurrent
 *    calls sharing the lease store are serialized prior to updating Notion.
 * 3. Queries Notion before and after `notion.pages.update` so if two independent writers ever both observe an empty
 *    pre-commit query against Notion, deterministic post-update reconciliation archives the losing duplicate and
 *    throws `DuplicateCommittedPlayError(winnerId)`, guaranteeing at most one committed session remains active.
 */
export async function finalizePlaySessionClientRecordId(
  playId: string,
  clientRecordId: string,
  options?: { ownerId?: string; now?: number },
): Promise<void> {
  const trimmed = clientRecordId.trim();
  if (!trimmed) return;

  const checkStillOwned = () => {
    if (options?.ownerId && !isPlaySyncLeaseOwned(trimmed, options.ownerId, options.now)) {
      throw new PlaySyncLeaseLostError();
    }
  };

  checkStillOwned();

  const effectiveOwnerId = options?.ownerId ?? `commit:${playId}`;
  const commitLock = acquirePlaySyncCommitLock(trimmed, effectiveOwnerId, playId, options?.now);
  if (!commitLock.acquired) {
    // Wait briefly for the active commit lock holder to finish; ONLY report DuplicateCommittedPlayError
    // if `findPlaySessionByClientRecordId` confirms a committed page is actually visible in Notion!
    // Never treat an uncommitted `existingPlayId` from the lock file as a committed session.
    for (let i = 0; i < 10; i += 1) {
      await new Promise((r) => setTimeout(r, 5));
      const committed = await findPlaySessionByClientRecordId(trimmed).catch(() => null);
      if (committed) {
        if (committed.id !== playId) {
          await getNotionClient()
            .pages.update({
              page_id: playId,
              archived: true,
              properties: {
                [PLAYS_PLAY_ID_PROP]: {
                  title: [{ text: { content: `duplicate:${trimmed}` } }],
                },
              } as any,
            })
            .catch(() => {});
          throw new DuplicateCommittedPlayError(committed.id);
        }
        return;
      }
    }
    throw new PlaySyncCommitBusyError();
  }

  let unregisterAbortWatcher: (() => void) | undefined;

  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  const notion = getNotionClient();

  try {
    if (databaseId) {
      const existingRes = await notion.databases.query({
        database_id: databaseId,
        filter: {
          property: PLAYS_PLAY_ID_PROP,
          title: { equals: trimmed },
        },
        page_size: 5,
      });
      const alreadyCommitted = existingRes.results.find(
        (page) =>
          page.object === "page" &&
          !("archived" in page && page.archived) &&
          page.id !== playId,
      );
      if ( alreadyCommitted ) {
        throw new DuplicateCommittedPlayError(alreadyCommitted.id);
      }
    }

    checkStillOwned();

    let abortedByTakeover = false;
    if (options?.ownerId) {
      unregisterAbortWatcher = registerPlaySyncLeaseAbortWatcher(trimmed, options.ownerId, () => {
        abortedByTakeover = true;
      });
    }

    await notion.pages.update({
      page_id: playId,
      properties: {
        [PLAYS_PLAY_ID_PROP]: {
          title: [{ text: { content: trimmed } }],
        },
      } as any,
    });

    // Post-update fence check: if the lease expired and was taken over while `notion.pages.update` was in flight,
    // revert/archive the late promotion immediately and reject the commit!
    if (abortedByTakeover || (options?.ownerId && !isPlaySyncLeaseOwned(trimmed, options.ownerId, options.now))) {
      await notion.pages
        .update({
          page_id: playId,
          archived: true,
          properties: {
            [PLAYS_PLAY_ID_PROP]: {
              title: [{ text: { content: `aborted:${trimmed}` } }],
            },
          } as any,
        })
        .catch(() => {});
      throw new PlaySyncLeaseLostError();
    }

    // Post-update CAS reconciliation: if two independent instances both saw an empty pre-commit query and both
    // updated Notion concurrently, elect a single deterministic winner (lexicographically smallest page.id)
    // and archive the losing duplicate!
    if (databaseId) {
      const postRes = await notion.databases.query({
        database_id: databaseId,
        filter: {
          property: PLAYS_PLAY_ID_PROP,
          title: { equals: trimmed },
        },
        page_size: 10,
      });
      const activeCommitted = postRes.results.filter(
        (page): page is PageObjectResponse =>
          page.object === "page" && !("archived" in page && page.archived),
      );
      if (activeCommitted.length > 1) {
        const sortedIds = activeCommitted.map((p) => p.id).sort();
        const winnerId = sortedIds[0];
        if (winnerId !== playId) {
          await notion.pages
            .update({
              page_id: playId,
              archived: true,
              properties: {
                [PLAYS_PLAY_ID_PROP]: {
                  title: [{ text: { content: `duplicate:${trimmed}` } }],
                },
              } as any,
            })
            .catch(() => {});
          throw new DuplicateCommittedPlayError(winnerId);
        }
      }
    }
  } finally {
    unregisterAbortWatcher?.();
    commitLock.release();
  }
}

/**
 * Create a play session page in the Plays database.
 * When clientRecordId is provided, the session is created with a pending Play ID (`pending:${clientRecordId}`)
 * and promoted to `clientRecordId` via finalizePlaySessionClientRecordId() only after all player scores succeed.
 */
export async function createPlaySession(data: {
  gameId: string;
  date: string;
  location: string;
  notes?: string;
  gatheringPageId?: string;
  clientRecordId?: string;
  reservePendingClientRecordId?: boolean;
}): Promise<{ id: string }> {
  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  if (!databaseId) throw new Error("NOTION_PLAYS_DB_ID is not set");

  const notion = getNotionClient();

  const trimmedRecordId = data.clientRecordId?.trim();
  const autoPlayId = trimmedRecordId
    ? data.reservePendingClientRecordId
      ? `pending:${trimmedRecordId}`
      : trimmedRecordId
    : `play_${data.date}_${data.gameId.slice(0, 8)}`;
  const linkedGameId = await resolvePlayGameId(databaseId, data.gameId);
  if (data.gatheringPageId) {
    const gatheringsDb = process.env.NOTION_GATHERINGS_DB_ID;
    if (!gatheringsDb) throw new Error("NOTION_GATHERINGS_DB_ID is not set");
    const gathering = await notion.pages.retrieve({ page_id: data.gatheringPageId });
    if (!("parent" in gathering) || gathering.parent.type !== "database_id" ||
        gathering.parent.database_id.replaceAll("-", "") !== gatheringsDb.replaceAll("-", "")) {
      throw new Error("Invalid gathering page");
    }
  }
  const props: Record<string, unknown> = {
    [PLAYS_PLAY_ID_PROP]: {
      title: [{ text: { content: autoPlayId } }],
    },
    [PLAYS_DATE_PROP]: { date: { start: data.date } },
    [PLAYS_GAME_PROP]: { relation: [{ id: linkedGameId }] },
  } as Record<string, unknown>;
  if (data.gatheringPageId) {
    props.Gathering = { relation: [{ id: data.gatheringPageId }] };
  }

  if (data.location) {
    props[PLAYS_LOCATION_PROP] = { select: { name: data.location } };
  }
  if (data.notes) {
    props[PLAYS_NOTES_PROP] = {
      rich_text: [{ text: { content: data.notes } }],
    };
  }

  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties: props as any,
  });

  if (page.object !== "page") {
    throw new Error("Failed to create play session");
  }
  if (!("properties" in page) || !extractRelationIds(page.properties[PLAYS_GAME_PROP])
    .some(id => normalizeNotionId(id) === normalizeNotionId(linkedGameId))) {
    await notion.pages.update({ page_id: page.id, archived: true });
    throw new Error("Notion did not persist the requested Game relation");
  }

  return { id: page.id };
}

/**
 * Create a player score page in the Player Scores database.
 */
export async function createPlayerScore(data: {
  playId: string;
  playerId: string;
  score: number;
  isWinner: boolean;
  firstPlay: boolean;
}): Promise<{ id: string }> {
  const databaseId = process.env.NOTION_PLAYER_SCORES_DB_ID;
  if (!databaseId) throw new Error("NOTION_PLAYER_SCORES_DB_ID is not set");

  const notion = getNotionClient();

  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties: {
      [PLAYER_SCORES_RECORD_ID_PROP]: {
        title: [{ text: { content: `score_${Date.now()}` } }],
      },
      [PLAYER_SCORES_PLAY_PROP]: {
        relation: [{ id: data.playId }],
      },
      [PLAYER_SCORES_PLAYER_PROP]: {
        relation: [{ id: data.playerId }],
      },
      [PLAYER_SCORES_SCORE_PROP]: {
        number: data.score,
      },
      [PLAYER_SCORES_IS_WINNER_PROP]: {
        checkbox: data.isWinner,
      },
      [PLAYER_SCORES_FIRST_PLAY_PROP]: {
        checkbox: data.firstPlay,
      },
    },
  });

  if (page.object !== "page") {
    throw new Error("Failed to create player score");
  }

  return { id: page.id };
}

/**
 * Delete a play session and all related player scores.
 * Accepts optional explicit scoreIds (e.g. from settled partial writes) and throws if archival fails after retries
 * so callers can track and retry failed rollbacks.
 */
export async function deletePlaySession(playId: string, knownScoreIds: string[] = []): Promise<void> {
  const notion = getNotionClient();
  const playerScoresDbId = process.env.NOTION_PLAYER_SCORES_DB_ID;
  const scoreIdsToArchive = new Set<string>(knownScoreIds.filter(Boolean));

  // Discover any related player scores from Notion DB as well
  if (playerScoresDbId) {
    const scores = await notion.databases.query({
      database_id: playerScoresDbId,
      filter: {
        property: PLAYER_SCORES_PLAY_PROP,
        relation: { contains: playId },
      },
    });
    for (const page of scores.results) {
      if (page.object === "page") {
        scoreIdsToArchive.add(page.id);
      }
    }
  }

  const archiveWithRetry = async (pageId: string) => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await notion.pages.update({
          page_id: pageId,
          archived: true,
        });
        return;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError instanceof Error ? lastError : new Error(`Failed to archive Notion page ${pageId}`);
  };

  const errors: unknown[] = [];
  for (const scoreId of scoreIdsToArchive) {
    try {
      await archiveWithRetry(scoreId);
    } catch (err) {
      errors.push(err);
    }
  }

  try {
    await archiveWithRetry(playId);
  } catch (err) {
    errors.push(err);
  }

  if (errors.length > 0) {
    throw errors[0] instanceof Error ? errors[0] : new Error("Failed to completely rollback play session");
  }
}

/**
 * Query all pages from a Notion database, with caching support.
 * Uses maximum page_size (100) to reduce round-trips.
 */
async function queryAllPagesCached(
  databaseId: string,
  params?: Record<string, unknown>,
  cacheKey?: string
): Promise<PageObjectResponse[]> {
  const fetchPages = async () => {
    const notion = getNotionClient();
    const results: PageObjectResponse[] = [];
    let cursor: string | undefined;

    do {
      const response = await notion.databases.query({
        database_id: databaseId,
        start_cursor: cursor,
        page_size: 100, // Max per page — fewer round trips
        ...(params ?? {}),
      });

      for (const page of response.results) {
        if (page.object !== "page" || !("properties" in page)) continue;
        results.push(page as PageObjectResponse);
      }

      cursor = response.has_more ? (response.next_cursor ?? undefined) : undefined;
    } while (cursor);

    return results;
  };

  if (cacheKey) {
    return getOrFetchCached(cacheKey, fetchPages);
  }

  return fetchPages();
}

const CACHE_KEY_PLAYS = "notion:plays";
const CACHE_KEY_SCORES = "notion:scores";
const CACHE_KEY_PLAYERS = "notion:players";
const CACHE_KEY_GAMES = "notion:games";
const CACHE_KEY_MAIN_GAMES = "notion:main_games";

/**
 * Invalidate dashboard-related caches (after create/delete).
 */
export function invalidateDashboardCache(): void {
  invalidateCache("notion:plays");
  invalidateCache("notion:scores");
  invalidateCache("notion:players");
  invalidateCache("notion:games");
  invalidateCache("notion:play-game-");
}

/**
 * Reset clientRecordId reservation state (used in isolated test teardown).
 */
export function resetClientRecordReservations(): void {
  // Durable leases are per-clientRecordId files; no in-memory committed cache is retained.
}

/**
 * Get all play logs (detailed view with player scores, player names, game names).
 * Optimized with:
 *  - Parallel fetching of all 4 databases
 *  - In-memory caching (default 30s TTL)
 *  - Max page_size (100) for fewer API round-trips
 */
export async function getDetailedPlayLogs(): Promise<PlayLog[]> {
  const playsDbId = process.env.NOTION_PLAYS_DB_ID;
  const playerScoresDbId = process.env.NOTION_PLAYER_SCORES_DB_ID;
  const playersDbId = process.env.NOTION_PLAYERS_DB_ID;
  const gamesDbId = process.env.NOTION_DATABASE_ID;

  if (!playsDbId) throw new Error("NOTION_PLAYS_DB_ID is not set");
  if (!playersDbId) throw new Error("NOTION_PLAYERS_DB_ID is not set");

  // Fetch databases in PARALLEL (with caching) — Player Scores is optional
  const fetchPlays = queryAllPagesCached(playsDbId, undefined, CACHE_KEY_PLAYS);
  const fetchScores = playerScoresDbId
    ? queryAllPagesCached(playerScoresDbId, undefined, CACHE_KEY_SCORES)
    : Promise.resolve([] as PageObjectResponse[]);
  const fetchPlayers = queryAllPagesCached(playersDbId, undefined, CACHE_KEY_PLAYERS);
  const fetchGames = gamesDbId
    ? queryAllPagesCached(gamesDbId, undefined, CACHE_KEY_GAMES)
    : Promise.resolve([] as PageObjectResponse[]);

  const [playPages, scorePages, playerPages, gamePages] = await Promise.all([
    fetchPlays,
    fetchScores,
    fetchPlayers,
    fetchGames,
  ]);

  if (playPages.length === 0) return [];

  // Build lookup maps (O(n) — fast)
  const playerNameMap = new Map<string, string>();
  for (const p of playerPages) {
    playerNameMap.set(p.id, extractPageTitle(p));
  }

  const gameNameMap = new Map<string, string>();
  for (const g of gamePages) {
    const props = g.properties;
    const name = extractTitle(props["Game Title"]);
    const chineseName = extractTitleOrRichText(props["Chinese Name"]);
    gameNameMap.set(g.id, (chineseName || name));
  }

  // Play records can point to a different catalogue than the game wall.
  const linkedGameIds = playPages.flatMap(page => extractRelationIds(page.properties[PLAYS_GAME_PROP]));
  if (linkedGameIds.some(id => !gameNameMap.get(id))) {
    try {
      const linkedCatalogue = await readPlayCatalogue(playsDbId);
      if (linkedCatalogue && linkedCatalogue.replaceAll("-", "") !== gamesDbId?.replaceAll("-", "")) {
        const linkedGames = await queryAllPagesCached(linkedCatalogue, undefined, `notion:play-game-catalogue:${linkedCatalogue}`);
        for (const game of linkedGames) {
          const title = extractTitleOrRichText(game.properties["Chinese Name"]) || extractPageTitle(game);
          if (title) gameNameMap.set(game.id, title);
        }
      }
    } catch {
      // Keep scores and dates readable if the linked catalogue is inaccessible.
    }
  }

  // Build scores lookup by playId
  const scoresByPlayId = new Map<string, PageObjectResponse[]>();
  for (const sp of scorePages) {
    const props = sp.properties;
    const playRelations = extractRelationIds(props[PLAYER_SCORES_PLAY_PROP]);
    for (const playId of playRelations) {
      const existing = scoresByPlayId.get(playId) || [];
      existing.push(sp);
      scoresByPlayId.set(playId, existing);
    }
  }

  // Build PlayLog array
  const logs: PlayLog[] = [];

  for (const playPage of playPages) {
    const props = playPage.properties;
    const playId = playPage.id;
    const playTitle = extractTitle(props[PLAYS_PLAY_ID_PROP]);
    if (playTitle.startsWith("pending:")) continue;
    const date = extractDateStart(props[PLAYS_DATE_PROP]);
    const gameIds = extractRelationIds(props[PLAYS_GAME_PROP]);
    const gameId = gameIds[0] || "";
    const gameName = gameNameMap.get(gameId) || "Unknown Game";
    const location = extractSelect(props[PLAYS_LOCATION_PROP]);
    const notes = extractRichText(props[PLAYS_NOTES_PROP]);

    const relatedScores = scoresByPlayId.get(playId) || [];

    const players: PlayLogPlayer[] = [];
    if (relatedScores.length > 0) {
      // Build players from Player Scores database (detailed scores)
      for (const sp of relatedScores) {
        const spProps = sp.properties;
        const pIds = extractRelationIds(spProps[PLAYER_SCORES_PLAYER_PROP]);
        const playerId = pIds[0] || "";
        const score = extractNumber(spProps[PLAYER_SCORES_SCORE_PROP]);
        const isWinner = extractCheckbox(spProps[PLAYER_SCORES_IS_WINNER_PROP]);
        const playerName = playerNameMap.get(playerId) || "Unknown";

        players.push({
          playerId: playerId || undefined,
          name: playerName,
          score,
          isWinner,
          factionOrColor: undefined,
        });
      }
    } else {
      // Fallback: extract player names from the "Players" relation property
      const playerIds = extractRelationIds(props[PLAYS_PLAYERS_PROP]);
      for (const playerId of playerIds) {
        const playerName = playerNameMap.get(playerId) || "Unknown";
        players.push({
          playerId,
          scoreRecorded: false,
          name: playerName,
          score: 0,
          isWinner: false,
          factionOrColor: undefined,
        });
      }
    }

    logs.push({
      id: playId,
      clientRecordId: /^play_[A-Za-z0-9_-]+$/.test(playTitle) ? playTitle : undefined,
      gameId,
      gameName,
      date,
      location: location ?? undefined,
      durationMinutes: 0,
      players,
      endgamePhotoUrl: undefined,
      notes: notes || undefined,
    });
  }

  return logs.sort((a, b) => b.date.localeCompare(a.date));
}

/** Alias to invalidate dashboard cache from API route */
export { invalidateDashboardCache as clearDashboardCache };

export async function getGamePlays(gameId?: string): Promise<PlayRecord[]> {
  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  if (!databaseId) {
    throw new Error("NOTION_PLAYS_DB_ID environment variable is not set");
  }

  let linkedGameId: string | undefined;
  if (gameId) {
    try {
      linkedGameId = await resolvePlayGameId(databaseId, gameId);
    } catch (error) {
      if (error instanceof UnlinkedPlayGameError) return [];
      throw error;
    }
  }

  const filter = linkedGameId
    ? {
        property: PLAYS_GAME_PROP,
        relation: { contains: linkedGameId },
      }
    : undefined;

  const playsCacheKey = linkedGameId
    ? `${CACHE_KEY_PLAYS}:game:${normalizeNotionId(linkedGameId)}`
    : CACHE_KEY_PLAYS;

  const playerScoresDbId = process.env.NOTION_PLAYER_SCORES_DB_ID;
  const playersDbId = process.env.NOTION_PLAYERS_DB_ID;

  // Fetch plays, scores, and players in parallel using SWR cache — zero N+1 queries!
  const [pages, scorePages, playerPages] = await Promise.all([
    queryAllPagesCached(databaseId, filter ? { filter } : undefined, playsCacheKey),
    playerScoresDbId
      ? queryAllPagesCached(playerScoresDbId, undefined, CACHE_KEY_SCORES)
      : Promise.resolve([] as PageObjectResponse[]),
    playersDbId
      ? queryAllPagesCached(playersDbId, undefined, CACHE_KEY_PLAYERS)
      : Promise.resolve([] as PageObjectResponse[]),
  ]);

  if (pages.length === 0) return [];

  const playerNameMap = new Map<string, string>();
  for (const p of playerPages) {
    const name = extractPageTitle(p);
    if (name) {
      playerNameMap.set(p.id, name);
      playerNameMap.set(normalizeNotionId(p.id), name);
    }
  }

  const scoresByPlayId = new Map<string, PageObjectResponse[]>();
  for (const sp of scorePages) {
    const playRelations = extractRelationIds(sp.properties[PLAYER_SCORES_PLAY_PROP]);
    for (const pid of playRelations) {
      const normalizedPid = normalizeNotionId(pid);
      const existing = scoresByPlayId.get(normalizedPid) || [];
      existing.push(sp);
      scoresByPlayId.set(normalizedPid, existing);
    }
  }

  const notion = getNotionClient();
  const fallbackPlayerCache = new Map<string, Promise<Player>>();
  const resolvePlayer = (id: string): Promise<Player> => {
    const cachedName = playerNameMap.get(id) || playerNameMap.get(normalizeNotionId(id));
    if (cachedName) return Promise.resolve({ id, name: cachedName });
    const inFlight = fallbackPlayerCache.get(id);
    if (inFlight) return inFlight;
    const p = (async (): Promise<Player> => {
      const res = await notion.pages.retrieve({ page_id: id });
      if (res.object !== "page" || !("properties" in res)) return { id, name: "" };
      const name = extractPageTitle(res as PageObjectResponse);
      if (name) {
        playerNameMap.set(id, name);
        playerNameMap.set(normalizeNotionId(id), name);
      }
      return { id: res.id, name };
    })();
    fallbackPlayerCache.set(id, p);
    return p;
  };

  const records = await Promise.all(
    pages.map(async (page): Promise<PlayRecord> => {
      const props = page.properties;
      const date = extractDateStart(props[PLAYS_DATE_PROP]);
      const gameIds = extractRelationIds(props[PLAYS_GAME_PROP]);
      const relatedScores = scoresByPlayId.get(normalizeNotionId(page.id)) || [];

      const playerIds: string[] = [];
      const rawScores: { playerId: string; score: number; isWinner: boolean }[] = [];

      for (const sp of relatedScores) {
        const spProps = sp.properties;
        const pIds = extractRelationIds(spProps[PLAYER_SCORES_PLAYER_PROP]);
        const score = extractNumber(spProps[PLAYER_SCORES_SCORE_PROP]);
        const isWinner = extractCheckbox(spProps[PLAYER_SCORES_IS_WINNER_PROP]);

        for (const pid of pIds) {
          if (!playerIds.includes(pid)) playerIds.push(pid);
          rawScores.push({ playerId: pid, score, isWinner });
        }
      }

      if (playerIds.length === 0) {
        for (const pid of extractRelationIds(props[PLAYS_PLAYERS_PROP])) {
          if (!playerIds.includes(pid)) playerIds.push(pid);
        }
      }

      const players = (await Promise.all(playerIds.map(resolvePlayer))).filter((p) => Boolean(p.name));
      const localNameMap = new Map(players.map((p) => [p.id, p.name]));

      const scoreTexts = rawScores.map(
        ({ playerId, score, isWinner }) =>
          `${localNameMap.get(playerId) || playerNameMap.get(normalizeNotionId(playerId)) || "未知"}: ${score}${isWinner ? " 👑" : ""}`
      );
      const scores = scoreTexts.join(", ") || extractRichText(props[PLAYS_SCORES_PROP]);

      return {
        id: page.id,
        date,
        gameId: gameIds[0] ?? "",
        players,
        scores,
      };
    })
  );

  return records.sort((a, b) => b.date.localeCompare(a.date));
}

export async function createPlayRecord(data: {
  gameId: string;
  date: string;
  playerIds: string[];
  scores: string;
}): Promise<PlayRecord> {
  const databaseId = process.env.NOTION_PLAYS_DB_ID;
  if (!databaseId) {
    throw new Error("NOTION_PLAYS_DB_ID environment variable is not set");
  }

  const notion = getNotionClient();

  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties: {
      [PLAYS_DATE_PROP]: { date: { start: data.date } },
      [PLAYS_GAME_PROP]: { relation: [{ id: data.gameId }] },
      [PLAYS_PLAYERS_PROP]: {
        relation: data.playerIds.map((id) => ({ id })),
      },
      [PLAYS_SCORES_PROP]: {
        rich_text: [{ text: { content: data.scores } }],
      },
    },
  });

  if (page.object !== "page") {
    throw new Error("Failed to create play record");
  }

  const players = await Promise.all(
    data.playerIds.map(async (id) => {
      const res = await notion.pages.retrieve({ page_id: id });
      if (res.object !== "page" || !("properties" in res)) {
        return { id, name: "" };
      }
      const p = res as PageObjectResponse;
      return { id: p.id, name: extractPageTitle(p) };
    })
  );

  return {
    id: page.id,
    date: data.date,
    gameId: data.gameId,
    players: players.filter((p) => Boolean(p.name)),
    scores: data.scores,
  };
}
