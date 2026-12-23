import data from './analyzer-playstyle-evidence.json';
import type { AnalyzerGame, Membership } from './collection-analyzer';

export const playstyles = [
  { id: 'space', label: '空間配置', rule: '形狀、位置、方向或鄰接改變後續可用空間或得分。只放到指定欄位不算。' },
  { id: 'actions', label: '行動資源競爭', rule: '他人拿走共用選項、骰子或占行動格，會減少或改變你的選擇。' },
  { id: 'map', label: '共享版圖經營', rule: '在同一張地圖布局，會改變其他玩家的連接、控制或擴張條件。' },
  { id: 'engine', label: '引擎構築', rule: '投入資源後，往後能反覆提高產量、效率或行動能力。固定收入本身不算。' },
  { id: 'market', label: '市場與競標', rule: '玩家的出價或交易行為改變價格、供需或優先權。固定價商店不算。' },
  { id: 'timing', label: '行動時機', rule: '同一個行動早做、晚做或先後順序不同，會改變可用性或效果。' },
  { id: 'deduction', label: '推理與隱藏資訊', rule: '根據線索或其他玩家的行為，推斷會左右決策的隱藏資訊。' },
  { id: 'team', label: '協作分工', rule: '隊友共擔成敗，且需要協調不同角色、行動或資訊。偶爾交易不算。' },
] as const;
export type Playstyle = typeof playstyles[number]['id'];
type Review = { yes: Playstyle[]; no: Playstyle[]; note: string; sources: string[] };
const audits = data as Record<string, Review>;
const excluded = new Set([280885]);
export const getStyleAudit = (id: number): Review | undefined => audits[String(id)];
export function styleMembership(id: number, style: Playstyle): Membership {
  const review = getStyleAudit(id);
  if (excluded.has(id) || !review?.note || !review.sources.length) return 'unknown';
  if (review.yes.includes(style)) return 'yes';
  return review.no.includes(style) ? 'no' : 'unknown';
}
export function eligibleStyleGames(games: AnalyzerGame[]): AnalyzerGame[] {
  return [...new Map(games.filter(game => !excluded.has(game.id)).map(game => [game.id, game])).values()];
}
export function playstyleCounts(games: AnalyzerGame[], style: Playstyle) {
  const counts = { yes: 0, no: 0, unknown: 0 };
  for (const game of games) counts[styleMembership(game.id, style)]++;
  return counts;
}
export function findStyleGames(games: AnalyzerGame[], style: Playstyle, status: Membership, search: string) {
  const term = search.trim().normalize('NFKC').toLocaleLowerCase();
  return games.filter(game => styleMembership(game.id, style) === status &&
    (!term || (game.title + ' ' + game.english + ' ' + game.id).normalize('NFKC').toLocaleLowerCase().includes(term)));
}
