import { useEffect, useRef, useState } from "react";
import PlayLogDetails from "./PlayLogDetails";
import { groupPlayerGames, type buildPlayerHistory, type PlayerHistoryEntry } from "@/lib/player-play-history";

interface Props {
  history: ReturnType<typeof buildPlayerHistory>;
  selectedKey: string;
  onSelect: (key: string) => void;
  ready: boolean;
}

const control = "btn-euro min-h-11 rounded-lg px-3 aria-pressed:border-brass aria-pressed:bg-brass/20";

export default function PlayerPlayHistory({ history, selectedKey, onSelect, ready }: Props) {
  const [query, setQuery] = useState("");
  const [gameKey, setGameKey] = useState("");
  const [grouped, setGrouped] = useState(false);
  const [openLog, setOpenLog] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const selected = history.profiles.find(player => player.key === selectedKey);
  const matching = history.profiles.filter(player => player.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const games = groupPlayerGames(selected?.entries ?? []);
  const game = games.find(item => item.key === gameKey);
  const groups = game ? [game] : games;
  const decided = selected?.entries.filter(({ log }) => log.players.some(player => player.isWinner)) ?? [];
  const wins = decided.filter(({ player }) => player.isWinner).length;

  useEffect(() => {
    if (selectedKey) heading.current?.focus();
  }, [selectedKey]);

  function select(key: string) {
    if (!key || key === selectedKey) return;
    setGameKey("");
    setOpenLog("");
    onSelect(key);
  }

  function rows(entries: PlayerHistoryEntry[]) {
    return <ul className="divide-y divide-grid-line">
      {entries.map(({ log, player }) => {
        const show = openLog === log.id;
        const score = player.scores?.length
          ? player.scores.map(item => `${item.label}：${item.value}`).join(" / ")
          : player.scoreRecorded === false ? "未記錄分數" : `${player.score} 分`;
        const result = player.isWinner ? "獲勝" : log.players.some(item => item.isWinner) ? "未獲勝" : "未標記勝負";
        return <li key={log.id} className="py-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <div className="min-w-0 break-words">
              <p className="text-sm text-ink-light">{log.date || "日期未記錄"}</p>
              <h3 className="font-semibold">{log.gameName}</h3>
              <p className="text-sm">{score} · {result}</p>
            </div>
            <button type="button" className="min-h-11 text-ink underline decoration-brass underline-offset-4" aria-expanded={show}
              aria-label={`${show ? "收合" : "看完整場次"} ${log.gameName} ${log.date}`}
              onClick={() => setOpenLog(show ? "" : log.id)}>
              {show ? "收合詳情" : "看完整場次"}
            </button>
          </div>
          {show && <div className="mt-3 rounded-lg border border-grid-line p-3">
            <PlayLogDetails log={log} onPlayer={index => select(history.keysByLog.get(log.id)?.[index] ?? "")} />
          </div>}
        </li>;
      })}
    </ul>;
  }

  return <section aria-label="依玩家瀏覽" className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
    <div className={`card-euro min-w-0 rounded-lg p-4 ${selected ? "hidden md:block" : ""}`}>
      <label htmlFor="player-history-search" className="block font-semibold">搜尋玩家</label>
      <input id="player-history-search" name="player" ref={searchInput} type="search" autoComplete="off" value={query}
        onChange={event => setQuery(event.target.value)}
        className="input-euro mt-2 min-h-11 w-full rounded-lg text-base" />
      {matching.length > 0 ? <ul className="mt-3 divide-y divide-grid-line">
        {matching.map(profile => <li key={profile.key}>
          <button type="button" aria-pressed={profile.key === selectedKey} onClick={() => select(profile.key)}
            className="flex min-h-11 w-full flex-wrap justify-between gap-x-2 rounded px-2 py-2 text-left aria-pressed:bg-brass/20">
            <span className="min-w-0 break-words font-semibold">{profile.name}{profile.key.startsWith("entry:") && <small className="ml-1">（身分未確認）</small>}</span>
            <span className="text-sm text-ink-light">{profile.entries.length} 場 · {profile.entries[0].log.date || "日期未記錄"}</span>
          </button>
        </li>)}
      </ul> : ready && <p role="status" className="mt-3 text-sm">{query ? "找不到符合的玩家" : "已載入的紀錄中沒有玩家"}</p>}
    </div>

    {selected ? <div className="card-euro min-w-0 rounded-lg p-4 md:p-5">
      <button type="button" className="min-h-11 text-ink underline decoration-brass underline-offset-4 md:hidden" onClick={() => {
        onSelect("");
        setGameKey("");
        setOpenLog("");
        requestAnimationFrame(() => searchInput.current?.focus());
      }}>返回玩家列表</button>
      <h2 ref={heading} tabIndex={-1} className="break-words font-heading text-2xl font-bold">{selected.name}</h2>
      <p className="mt-2 text-sm text-ink-light">
        {selected.entries.length} 場遊玩 · {games.length} 款遊戲 · 最近遊玩 {selected.entries[0].log.date || "日期未記錄"}
      </p>
      {decided.length > 0 && <p className="mt-1 text-sm">
        勝率 {Math.round(wins * 100 / decided.length)}%（{wins} 勝／{decided.length} 場有勝負紀錄）
      </p>}
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <div role="group" aria-label="場次排列" className="flex flex-wrap gap-2">
          <button type="button" className={control} aria-pressed={!grouped} onClick={() => setGrouped(false)}>全部場次</button>
          <button type="button" className={control} aria-pressed={grouped} onClick={() => setGrouped(true)}>依遊戲分組</button>
        </div>
        <label className="min-w-0 text-sm">篩選遊戲
          <select name="game" value={game?.key ?? ""} onChange={event => { setGameKey(event.target.value); setOpenLog(""); }}
            className="input-euro block min-h-11 max-w-full rounded-lg text-base">
            <option value="">全部遊戲</option>
            {games.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4">
        {grouped ? groups.map(item => <details key={item.key} className="mb-2 rounded-lg border border-grid-line px-3">
          <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">
            {item.name} · {item.entries.length} 場
            <span className="ml-2 text-sm font-normal text-ink-light">最近 {item.entries[0].log.date || "日期未記錄"}</span>
          </summary>
          {rows(item.entries)}
        </details>) : rows(game?.entries ?? selected.entries)}
      </div>
    </div> : <p className="hidden rounded-lg border border-grid-line p-5 text-ink-light md:block">選擇玩家以查看遊玩紀錄。</p>}
  </section>;
}
