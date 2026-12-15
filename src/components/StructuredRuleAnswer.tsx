"use client";

import { Component, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, BookOpen, CheckCircle2, ListOrdered, Trophy } from "lucide-react";
import type { KnowledgeAnswer } from "@/lib/knowledge-records";
import {
  buildStructuredRuleAnswer,
  type AnswerEvidenceEntry,
} from "@/lib/structured-rule-answer";

/**
 * Deterministic whitelist structured rule Q&A card.
 * Renders Conclusion -> Numbered Steps -> Expandable Exceptions (with source links)
 * -> Optional Scoring Table. Falls back cleanly to the verbatim raw answer paragraph
 * whenever grounded structured sections are unavailable.
 */
type AnswerProps = {
  gameId?: string;
  answer: KnowledgeAnswer;
  entries: AnswerEvidenceEntry[];
  sourceHref?: (page: number, blockId: string) => string;
};

class AnswerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function StructuredRuleAnswer(props: AnswerProps) {
  const fallback = (
    <p className="mt-2 whitespace-pre-wrap leading-8" data-testid="qa-raw-fallback">
      {props.answer.answer}
    </p>
  );
  return (
    <AnswerBoundary key={props.answer.answer} fallback={fallback}>
      <AnswerCard {...props} fallback={fallback} />
    </AnswerBoundary>
  );
}

function AnswerCard({ gameId, answer, entries, sourceHref, fallback }: AnswerProps & { fallback: ReactNode }) {
  const structured = buildStructuredRuleAnswer(gameId, answer, entries);
  if (!structured) return fallback;

  return (
    <div className="mt-3 space-y-3" data-testid="qa-structured-card">
      <div className="qa-structured-conclusion" data-testid="qa-structured-conclusion">
        <p className="qa-structured-label">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>結論</span>
        </p>
        <p className="mt-1.5 whitespace-pre-wrap text-base leading-8 text-ink">
          {structured.conclusion}
        </p>
      </div>

      {structured.steps.length > 0 && (
        <section
          className="qa-structured-panel"
          aria-label="執行步驟"
          data-testid="qa-structured-steps"
        >
          <h4 className="qa-structured-label">
            <ListOrdered size={14} aria-hidden="true" />
            <span>對應規則步驟</span>
          </h4>
          <ol className="beginner-numbered-list mt-2.5 space-y-2">
            {structured.steps.map((step, index) => (
              <li key={index} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                <span className="beginner-step-num" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="min-w-0">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {structured.exceptions.length > 0 && (
        <details
          className="qa-structured-exceptions"
          data-testid="qa-structured-exceptions"
        >
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-2 text-sm font-semibold text-ink">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle size={14} aria-hidden="true" className="text-brass" />
              <span>例外與限制（{structured.exceptions.length} 條）</span>
            </span>
            <span className="text-xs font-normal text-ink-light">點此展開核對</span>
          </summary>
          <div className="space-y-3 border-t border-grid-line/70 pt-3">
            {structured.exceptions.map((item) => (
              <div
                key={`${item.blockId}:${item.label}`}
                className={
                  item.label === "限制"
                    ? "rule-callout rule-callout-restriction"
                    : "rule-callout rule-callout-exception"
                }
              >
                <p className="text-xs font-semibold text-ink-light">
                  {item.label} · {item.title}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-ink">
                  {item.text}
                </p>
                {sourceHref && item.pages.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.pages.map((page) => (
                      <Link
                        key={`${item.blockId}-${page}`}
                        href={sourceHref(page, item.blockId)}
                        className="knowledge-link inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-grid-line bg-parchment-light px-3 text-xs font-medium underline"
                      >
                        <BookOpen size={13} aria-hidden="true" />
                        <span>核對原文 · 第 {page} 頁</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </details>
      )}

      {structured.scoringTable && (
        <section
          className="qa-structured-panel"
          aria-label="計分速查表"
          data-testid="qa-structured-table"
        >
          <h4 className="qa-structured-label">
            <Trophy size={14} aria-hidden="true" />
            <span>{structured.scoringTable.title}</span>
          </h4>
          <div className="beginner-table-wrap mt-2.5">
            <table className="beginner-scoring-table">
              <thead>
                <tr>
                  <th scope="col">計分項目</th>
                  <th scope="col">計算方式</th>
                  <th scope="col">分數／重點</th>
                </tr>
              </thead>
              <tbody>
                {structured.scoringTable.rows.map((row) => (
                  <tr key={row.category}>
                    <th scope="row">{row.category}</th>
                    <td>{row.howToScore}</td>
                    <td>{row.pointsNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
