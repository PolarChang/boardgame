import type { EditorialBlock, EditorialDocument } from "@/lib/editorial";
import nearbyFigures from "@/lib/published-rule-crops.json";
import editions from "@/lib/published-rule-pages.json";
import type { RuleImage } from "./RuleImageViewer";
import { ids, pages } from "@/lib/editorial";
import { ruleVisuals } from "@/lib/editorial-visuals";
import { pdfPageLink } from "@/lib/editorial-reader";
import EditorialVisuals from "./EditorialVisuals";
import InlineRuleVisuals from "./InlineRuleVisuals";
import RuleImageViewer from "./RuleImageViewer";

const wealthImages = [
  { id: "first", label: "首次計分", src: "/knowledge/hegemony/wealth-example-v1-2.png", alt: "資本 57：標記首次向右移三格，基本 3 分，加上獎勵 9 分。", provenance: "《領國者》英文規則 v1.2 · 第 21 頁" },
  { id: "later", label: "後續計分", src: "/knowledge/hegemony/wealth-later-v1-2.png", alt: "資本 166：財富標記再向右移四格，基本 7 分，加上獎勵 12 分。", provenance: "《領國者》英文規則 v1.2 · 第 21 頁" },
];

type PageEdition = { version: string; source: string; digest: string; pages: number[] };
const pageEditions: Record<string, PageEdition> = editions;

export function publishedPageImages(gameId: string, document: EditorialDocument, block: EditorialBlock, version: string): RuleImage[] {
  const edition = pageEditions[gameId];
  if (!edition || edition.version !== version) return [];
  const source = document.blocks.find(item => item.id === edition.source && item.kind === "來源");
  if (!source) return [];
  const cited = new Set(block.kind === "FAQ" ? ids(block.fields.引用) : []);
  const rules = [block, ...document.blocks.filter(item => item.kind === "規則" && cited.has(item.id))];
  const matching = rules.filter(item => ids(item.fields.來源).includes(source.id));
  const numbers = new Set(matching.flatMap(item => pages(item.fields.PDF頁碼)));
  const directory = `/knowledge/pages/${gameId}/${edition.digest}`;
  const crops: Record<string, Record<string, number>> = nearbyFigures;
  const originalPages = [...numbers].filter(n => edition.pages.includes(n)).map(n => {
    const label = `第 ${n} 頁`;
    const name = source.fields.名稱 || "規則書";
    const original = pdfPageLink(source.fields.網址 || "", String(n));
    return { id: String(n), label, src: `${directory}/${n}.webp`,
      alt: `${name}，PDF ${label}原頁`, provenance: `${name} · PDF ${label}`, sourceHref: original?.href };
  });
  const illustrations = matching.flatMap(rule => {
    const page = crops[gameId]?.[rule.id];
    const original = originalPages.find(image => image.id === String(page));
    if (!original) return [];
    const title = rule.fields.標題 || rule.fields.問題;
    return [{ ...original, id: rule.id, label: `第 ${page} 頁局部`, src: `${directory}/${rule.id}.webp`,
      alt: `${title}引用段落附近的原書圖文，PDF 第 ${page} 頁` }];
  });
  return [...illustrations, ...originalPages];
}

export default function PlayerRuleImages({ gameId, document, block, version }: {
  gameId: string; document: EditorialDocument; block: EditorialBlock; version: string;
}) {
  const references = block.kind === "FAQ" ? ids(block.fields.引用) : [];
  const visuals = [block.id, ...references].flatMap(id => ruleVisuals(document, id, version));
  const unique = [...new Map(visuals.map(image => [image.asset_id, image])).values()];
  const sourcePages = new Set(document.blocks.filter(item => item.kind === "圖片" && item.fields.類型 === "原書頁面").map(item => item.id));
  const releasedPages = unique.filter(image => sourcePages.has(image.block_id)).map(image => {
    const book = document.blocks.find(item => item.kind === "來源" && item.id === image.source_id);
    return { id: image.asset_id, label: `第 ${image.page} 頁`, alt: image.alt, provenance: image.caption,
      src: `/api/rules/knowledge/games/${encodeURIComponent(gameId)}/editorial/visuals/${image.asset_id}?version=${encodeURIComponent(version)}&public=1`,
      sourceHref: pdfPageLink(book?.fields.網址 || "", String(image.page))?.href };
  });
  const wealth = gameId === "bgg-321608" && ["RULE-045", "HEG-053", "HEG-062"].includes(block.id);
  const source = wealth && document.blocks.find(item => item.kind === "來源" && item.id === "SRC-001" && item.fields.名稱 === "Hegemony_-_English_Rulebook_v1.2_-_Highlighted_Changes.pdf" && item.fields.版本 === "v1.2");
  const originalPages = !source && !unique.length ? publishedPageImages(gameId, document, block, version) : [];
  return <>
    <InlineRuleVisuals gameId={gameId} blockId={block.id} variant={block.kind === "術語" ? "term" : "rule"} />
    <EditorialVisuals gameId={gameId} visuals={unique.filter(image => !sourcePages.has(image.block_id))} publicRead />
    {releasedPages.length > 0 && <RuleImageViewer images={releasedPages} caption={`原書對照 · ${releasedPages[0].label}`} compact />}
    {originalPages.length > 0 && <RuleImageViewer images={originalPages} caption={`原書對照 · ${originalPages[0].label}`} compact />}
    {source && <RuleImageViewer images={wealthImages} caption="財富計分例：首次計分時，57 資本得 12 分。" sourceHref={pdfPageLink(source.fields.網址, "21")?.href} />}
  </>;
}
