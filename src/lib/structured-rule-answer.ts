import type { answerEvidence } from "./knowledge-evidence";
import type { KnowledgeAnswer } from "./knowledge-records";
import { getRuleBeginnerGuide, type ScoringQuickTable } from "./rule-beginner-guide";

export type AnswerEvidenceEntry = ReturnType<typeof answerEvidence>["entries"][number];

export interface StructuredExceptionItem {
  blockId: string;
  title: string;
  label: "例外" | "限制";
  text: string;
  pages: number[];
}

export interface StructuredRuleAnswerView {
  conclusion: string;
  steps: string[];
  exceptions: StructuredExceptionItem[];
  scoringTable: ScoringQuickTable | null;
}

/**
 * Parse numbered steps (e.g. "1. ... 2. ... 3. ..." or "1. ...。2. ...") from a
 * rule block's `步驟` field without inventing or rewriting any wording.
 */
export function parseNumberedSteps(raw?: string): string[] {
  const text = (raw || "").trim();
  if (!text) return [];

  const parts = text
    .split(/(?:^|(?<=[。；;！!？?\s]))\s*(?=\d+\.\s+)/)
    .map((item) => item.replace(/^\d+\.\s*/, "").trim())
    .filter(Boolean);

  return parts.length >= 2 ? parts : [];
}

/**
 * Build a deterministic, whitelist-only structured presentation for a rule Q&A answer
 * strictly from the answer text and its verified cited rule blocks.
 * Returns `null` when the answer is a clarification/abstention or lacks grounded
 * structured sections so the UI falls back to the raw answer + citations verbatim.
 */
export function buildStructuredRuleAnswer(
  gameId: string | undefined,
  answer: KnowledgeAnswer,
  entries: AnswerEvidenceEntry[]
): StructuredRuleAnswerView | null {
  try {
    return buildAnswerView(gameId, answer, entries);
  } catch {
    // Malformed evidence must not prevent access to the original answer.
    return null;
  }
}

function buildAnswerView(
  gameId: string | undefined,
  answer: KnowledgeAnswer,
  entries: AnswerEvidenceEntry[]
): StructuredRuleAnswerView | null {
  const conclusion = (answer.answer || "").trim();
  if (!conclusion) return null;
  if (answer.kind === "clarification" || answer.kind === "abstained") {
    return null;
  }
  if (!entries.length) return null;

  const steps: string[] = [];
  const exceptions: StructuredExceptionItem[] = [];
  let hasScoringRule = false;

  for (const entry of entries) {
    const block = entry.block;
    if (steps.length === 0 && block.fields.步驟) {
      steps.push(...parseNumberedSteps(block.fields.步驟));
    }

    const title = block.fields.標題 || block.fields.問題 || block.id;
    const exceptionText = (block.fields.例外 || "").trim();
    if (exceptionText && exceptionText !== "未確認" && exceptionText !== "無") {
      exceptions.push({
        blockId: block.id,
        title,
        label: "例外",
        text: exceptionText,
        pages: entry.pages,
      });
    }

    const restrictionText = (block.fields.限制 || "").trim();
    if (restrictionText && restrictionText !== "未確認" && restrictionText !== "無") {
      exceptions.push({
        blockId: block.id,
        title,
        label: "限制",
        text: restrictionText,
        pages: entry.pages,
      });
    }

    if (block.fields.大項 === "計分與結束") {
      hasScoringRule = true;
    }
  }

  const scoringTable =
    hasScoringRule && gameId ? (getRuleBeginnerGuide(gameId)?.scoring ?? null) : null;

  if (steps.length === 0 && exceptions.length === 0 && !scoringTable) {
    return null;
  }

  return {
    conclusion,
    steps,
    exceptions,
    scoringTable,
  };
}
