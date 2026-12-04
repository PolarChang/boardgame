import Image from "next/image";
import type { PlayLog } from "@/lib/types";

// Helper to render a tiny wax seal icon for winners
export function WaxSeal({ size = "sm" }: { size?: "sm" | "xs" }) {
  const dim = size === "sm" ? "w-5 h-5" : "w-4 h-4";
  const fontSize = size === "sm" ? "text-[9px]" : "text-[7px]";
  return (
    <span
      className={`${dim} ${fontSize} wax-seal inline-flex items-center justify-center flex-shrink-0`}
      title="獲勝"
    >
      👑
    </span>
  );
}

export default function PlayLogDetails({ log, onPlayer }: { log: PlayLog; onPlayer?: (index: number) => void }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Photo display */}
      <div>
        <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink-light mb-3">
          終局盤面
        </h3>
        {log.endgamePhotoUrl ? (
          <div className="vintage-frame w-full max-w-md">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src={log.endgamePhotoUrl}
                alt={`${log.gameName} 終局盤面`}
                fill
                className="object-contain"
                sizes="500px"
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-32 border border-dashed border-grid-line rounded bg-parchment">
            <p className="text-xs text-ink-muted">尚無盤面照片</p>
          </div>
        )}
      </div>

      {/* Score breakdown */}
      <div>
        <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-ink-light mb-3">
          分數明細
        </h3>
        <div className="space-y-2">
          {log.players.map((p, i) => (
            <div
              key={i}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 ${
                p.isWinner
                  ? "border-brass bg-brass/5"
                  : "border-grid-line bg-parchment"
              }`}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {p.isWinner && <WaxSeal size="xs" />}
                {onPlayer ? (
                  <button type="button" onClick={() => onPlayer(i)} className="min-h-11 min-w-0 break-words text-left text-ink underline decoration-brass underline-offset-4">
                    {p.name}
                  </button>
                ) : <span className="break-words text-sm">{p.name}</span>}
                {p.factionOrColor && (
                  <span className="text-xs text-ink-muted">({p.factionOrColor})</span>
                )}
                {p.victoryCondition && (
                  <span className="text-xs text-euro-blue ml-1">{p.victoryCondition}</span>
                )}
              </div>
              <div className="flex flex-col items-end">
                {p.scores && p.scores.length > 0 ? (
                  p.scores.map((s, si) => (
                    <span
                      key={si}
                      className={`font-heading text-sm ${
                        p.isWinner ? "font-bold text-wax-red" : "text-ink"
                      }`}
                    >
                      {s.label}: {s.value}
                    </span>
                  ))
                ) : (
                  <span
                    className={`font-heading text-base ${
                      p.isWinner ? "font-bold text-wax-red" : "text-ink"
                    }`}
                  >
                    {p.scoreRecorded === false ? "未記錄分數" : `${p.score} 分`}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Notes & metadata */}
        <div className="mt-4 space-y-1 text-xs text-ink-light">
          {log.durationMinutes > 0 && <p>⏱ 遊戲時長：{log.durationMinutes} 分鐘</p>}
          {log.location && <p>📍 地點：{log.location}</p>}
          {log.victoryCondition && <p>🏆 勝利方式：{log.victoryCondition}</p>}
          {log.notes && (
            <p className="italic text-ink-muted mt-2">&ldquo;{log.notes}&rdquo;</p>
          )}
          {log.nextSessionReminder && (
            <p className="mt-2 whitespace-pre-wrap break-words"><strong>下次開桌提醒</strong><br />{log.nextSessionReminder}</p>
          )}
        </div>
      </div>
    </div>
  );
}
