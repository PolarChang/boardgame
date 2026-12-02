import { EditorialBlock } from "@/lib/editorial";
import { emptyField } from "@/lib/editorial-topics";

const ORDER = [
  "內容",
  "詳細說明",
  "說明",
  "答案",
  "條件",
  "步驟",
  "成本",
  "結果",
  "限制",
  "例外",
  "範例",
  "舉例",
  "教學提示",
  "注意事項",
  "相關規則",
  "引用",
  "角色",
  "人數",
  "擴充",
  "大項",
  "來源",
  "PDF頁碼",
  "原文",
  "狀態",
];
const METADATA = ["角色", "人數", "擴充", "大項", "狀態"];

function calloutClass(key: string): string {
  if (key === "限制") return "rule-callout rule-callout-restriction";
  if (key === "例外") return "rule-callout rule-callout-exception";
  if (key === "範例" || key === "舉例") return "rule-callout rule-callout-example";
  if (key === "教學提示" || key === "注意事項") return "rule-callout rule-callout-tip";
  if (key === "條件" || key === "成本") return "rule-callout";
  return "";
}

function fieldBadge(key: string): string | null {
  if (key === "限制") return "禁止與限制";
  if (key === "例外") return "特殊例外";
  if (key === "範例" || key === "舉例") return "實戰範例";
  if (key === "教學提示" || key === "注意事項") return "開桌提醒";
  if (key === "條件") return "觸發條件";
  if (key === "成本") return "執行成本";
  return null;
}

export default function EditorialBlockCard({
  block,
  playerView = false,
}: {
  block: EditorialBlock;
  playerView?: boolean;
}) {
  const entries = Object.entries(block.fields)
    .filter(
      ([key, value]) =>
        value &&
        !emptyField(value) &&
        !(playerView && ["引用", "來源", "相關規則", "PDF頁碼"].includes(key)) &&
        !["標題", "問題", "原文", ...METADATA].includes(key) &&
        value.trim() !== "未確認"
    )
    .sort(
      ([a], [b]) =>
        (ORDER.includes(a) ? ORDER.indexOf(a) : 100) -
        (ORDER.includes(b) ? ORDER.indexOf(b) : 100)
    );
  const pending = Object.entries(block.fields)
    .filter(([, value]) => value.includes("未確認"))
    .map(([key]) => key);
  const visibleMeta = METADATA.filter(
    (key) =>
      !(playerView && key === "狀態" && block.fields[key] === "已確認") &&
      block.fields[key] &&
      !emptyField(block.fields[key])
  );
  const heading =
    block.fields.標題 ||
    block.fields.問題 ||
    block.fields.章節 ||
    block.fields.名稱 ||
    block.fields.中文 ||
    block.fields.遊戲;
  const pageText = block.fields.PDF頁碼?.trim();

  return (
    <article
      id={block.id}
      className="card-euro scroll-mt-24 rounded-xl border border-grid-line p-5 sm:p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-grid-line/70 pb-3">
        <div className="min-w-0">
          {!playerView && (
            <p className="knowledge-eyebrow mb-1">
              {block.kind} · {block.id}
            </p>
          )}
          <h3 className="font-heading text-lg font-bold leading-snug text-ink">
            {heading}
          </h3>
        </div>
        {pageText && (
          <span className="knowledge-stat-pill shrink-0">
            原書 <strong>p.{pageText}</strong>
          </span>
        )}
      </header>

      {visibleMeta.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {visibleMeta.map((key) => (
            <span
              key={key}
              className="rounded-full border border-grid-line bg-parchment/60 px-3 py-0.5 text-xs text-ink-light"
            >
              {key}：{block.fields[key]}
            </span>
          ))}
        </div>
      )}

      {!playerView && pending.length > 0 && (
        <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          待校對：{pending.join("、")}（尚未核實，不代表沒有條件或例外）
        </p>
      )}

      <dl className="mt-5 space-y-4">
        {entries.map(([key, value]) => {
          const badge = fieldBadge(key);
          const wrapperClass = calloutClass(key);
          return (
            <div key={key} className={wrapperClass}>
              <dt className="flex items-center gap-2 text-xs font-semibold tracking-wider text-ink-light">
                <span>{key === "PDF頁碼" ? "PDF 頁碼" : key}</span>
                {badge && (
                  <span className="rounded-full border border-current/25 px-2 py-0.5 text-[10px]">
                    {badge}
                  </span>
                )}
              </dt>
              <dd className="mt-2 max-w-prose whitespace-pre-wrap break-words text-base leading-8 text-ink">
                {key === "網址" && /^https:\/\//.test(value) ? (
                  <a
                    className="text-brass underline"
                    href={value}
                    target="_blank"
                    rel="noreferrer"
                  >
                    開啟原始來源
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      {block.fields.原文 && (
        <details className="rule-citation-box text-sm">
          <summary className="cursor-pointer font-medium text-brass">
            展開原文核對 {!playerView && (block.fields.來源 || block.id)}{" "}
            {pageText ? `第 ${pageText} 頁` : ""}
          </summary>
          <blockquote className="rule-citation-quote whitespace-pre-wrap">
            {block.fields.原文}
          </blockquote>
        </details>
      )}
    </article>
  );
}
