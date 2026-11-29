import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const categoryCounts = {direct:20, exceptions:20, context:15, conversation:10, insufficient:10, adversarial:5};
export function inspectQualitySuite(suite) {
  const errors = [];
  if (!Array.isArray(suite.cases)) return {errors:["缺少 cases"], reviewed:0, pending:0};
  if (suite.cases.some(c => !c || typeof c !== "object")) return {errors:["題目結構無效"], reviewed:0, pending:suite.cases.length};
  if (suite.cases.length !== 80) errors.push("題庫必須有 80 題");
  if (new Set(suite.cases.map(c => c.id)).size !== suite.cases.length) errors.push("題目編號重複");
  if (suite.cases.filter(c => c.split === "holdout").length !== 20) errors.push("保留驗收題必須為 20 題");
  for (const [category, count] of Object.entries(categoryCounts)) if (suite.cases.filter(c => c.category === category).length !== count) errors.push(`${category} 題數須為 ${count}`);
  let reviewed = 0;
  for (const c of suite.cases) {
    const issue = message => errors.push(`${c.id}: ${message}`);
    if (!Array.isArray(c.turns) || !c.turns.length || c.turns.some(t => typeof t.question !== "string" || t.question.length < 2 || t.question.length > 500)) issue("問題長度或 turns 無效");
    if (!["development", "holdout"].includes(c.split)) issue("split 無效");
    if (!["pending", "reviewed"].includes(c.review_status)) issue("review_status 無效");
    if (c.review_status === "reviewed") {
      const before = errors.length;
      if (!c.reviewed_by?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(c.reviewed_at || "")) issue("須記錄人工核對者與日期");
      if (!/^[a-f0-9]{64}$/.test(suite.release_version || "")) issue("须固定實際正式版本");
      if (!["answer", "clarification", "abstained"].includes(c.expected?.decision)) issue("須明確指定回答、追問或拒答");
      if (!c.expected?.rationale?.trim()) issue("須說明標準判定及原因");
      if (c.expected?.decision === "answer" && (!c.expected.answer?.trim() || !Array.isArray(c.expected.required_citations) || !c.expected.required_citations.length || !Array.isArray(c.expected.must_include) || !c.expected.must_include.length)) issue("可答題須有標準答案、必要來源與必含要點");
      if (Array.isArray(c.expected?.required_citations) && c.expected.required_citations.some(ref => !ref || typeof ref.rule_id !== "string" || typeof ref.source_id !== "string" || !Number.isInteger(ref.pdf_page) || ref.pdf_page < 1)) issue("必要來源須提供規則、來源 ID 與有效 PDF 頁次");
      if (c.expected?.decision !== "answer" && !c.expected?.must_not_include?.length) issue("追問／拒答題須列出禁止推斷內容");
      if (errors.length === before) reviewed++;
    }
  }
  return {errors, reviewed, pending:suite.cases.length - reviewed};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  try {
    const suite = JSON.parse(readFileSync(resolve(root, "docs/knowledge-quality/hegemony-cases.json"), "utf8"));
    const report = inspectQualitySuite(suite);
    const source = readFileSync(resolve(root, suite.source_manuscript));
    if (createHash("sha256").update(source).digest("hex") !== suite.source_sha256) report.errors.push("來源稿已變更，須重新核對候選來源與題庫版本");
    console.log(`題庫 ${suite.cases.length} 題；人工完成 ${report.reviewed}；待核對 ${report.pending}；保留驗收 20 題。`);
    for (const error of report.errors) console.error(error);
    if (report.errors.length || (process.argv.includes("--require-reviewed") && report.pending)) process.exitCode = 1;
    if (report.pending) console.log("尚不可作為模型品質驗收依據；此指令不呼叫模型。");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
