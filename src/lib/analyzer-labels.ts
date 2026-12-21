import glossary from "./analyzer-labels.zh-TW.json";

export type AnalyzerBggGroup = keyof typeof glossary;

export function analyzerBggLabel(group: AnalyzerBggGroup, english: string) {
  const meanings: Readonly<Partial<Record<string, string>>> = glossary[group];
  const zh = Object.prototype.hasOwnProperty.call(meanings, english) ? meanings[english] : undefined;
  return { english, zh, bilingual: zh ? `${zh}（${english}）` : english };
}

