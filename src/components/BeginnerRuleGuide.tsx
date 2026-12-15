"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Footprints,
  ListChecks,
  Minus,
  Plus,
  Trophy,
  X,
} from "lucide-react";
import type { RuleBeginnerGuide } from "@/lib/rule-beginner-guide";

/**
 * Plain-language 1-sentence goal + 5 key-term one-liner cards that jump to
 * and open the top glossary section (`#glossary`).
 */
export function BeginnerQuickStartTop({
  guide,
  onSelectTerm,
}: {
  guide: RuleBeginnerGuide;
  onSelectTerm: (termId: string) => void;
}) {
  return (
    <div className="mt-4 space-y-4">
      <div
        className="beginner-goal-callout"
        data-testid="beginner-plain-goal"
      >
        <p className="beginner-goal-label">
          <Compass size={14} aria-hidden="true" />
          <span>一句話看懂這款遊戲</span>
        </p>
        <p className="mt-1.5 text-base font-medium leading-7 text-ink">
          {guide.plainGoal}
        </p>
      </div>

      <div data-testid="beginner-key-terms">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-ink">{guide.keyTermsTitle}</h3>
          <span className="text-xs text-ink-light">點小卡直接跳到開篇術語圖解</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {guide.keyTerms.map((term) => (
            <button
              key={term.termId}
              type="button"
              onClick={() => onSelectTerm(term.termId)}
              data-key-term={term.termId}
              className="beginner-term-card"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="flex flex-wrap items-baseline gap-1.5">
                  <strong className="text-sm font-bold text-ink">{term.zh}</strong>
                  <span className="font-serif text-xs text-ink-light">{term.en}</span>
                </span>
                <ArrowUpRight
                  size={14}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-brass"
                />
              </span>
              <span className="mt-1.5 block text-xs leading-5 text-ink-light">
                {term.oneLiner}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Structured 2-part numbered setup (Shared Board vs Each Player) + compact
 * responsive end-game scoring table.
 */
export function BeginnerSetupAndScoring({
  guide,
}: {
  guide: RuleBeginnerGuide;
}) {
  return (
    <div className="mt-6 space-y-6">
      <section
        id="beginner-setup"
        data-testid="beginner-setup"
        aria-labelledby="beginner-setup-heading"
        className="scroll-mt-24 space-y-3"
      >
        <div className="flex items-center gap-2">
          <ListChecks size={17} aria-hidden="true" className="text-brass" />
          <h3 id="beginner-setup-heading" className="font-heading text-base font-bold text-ink">
            開局設置（分區編號步驟）
          </h3>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="beginner-setup-panel">
            <h4 className="text-sm font-bold text-ink">{guide.setup.sharedTitle}</h4>
            <ol className="beginner-numbered-list mt-3 space-y-2.5">
              {guide.setup.sharedSteps.map((step, index) => (
                <li key={index} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                  <span className="beginner-step-num" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="min-w-0">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="beginner-setup-panel">
            <h4 className="text-sm font-bold text-ink">{guide.setup.playerTitle}</h4>
            <ol className="beginner-numbered-list mt-3 space-y-2.5">
              {guide.setup.playerSteps.map((step, index) => (
                <li key={index} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                  <span className="beginner-step-num" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="min-w-0">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {guide.setup.firstTimeTip && (
          <p className="rule-callout rule-callout-tip text-sm leading-6 text-ink">
            <strong>新手開局建議：</strong>
            {guide.setup.firstTimeTip}
          </p>
        )}
      </section>

      <section
        id="beginner-scoring"
        data-testid="beginner-scoring"
        aria-labelledby="beginner-scoring-heading"
        className="scroll-mt-24 space-y-2.5"
      >
        <div className="flex items-center gap-2">
          <Trophy size={17} aria-hidden="true" className="text-brass" />
          <h3 id="beginner-scoring-heading" className="font-heading text-base font-bold text-ink">
            {guide.scoring.title}
          </h3>
        </div>
        <p className="text-sm text-ink-light">{guide.scoring.subtitle}</p>
        <div className="beginner-table-wrap">
          <table className="beginner-scoring-table">
            <thead>
              <tr>
                <th scope="col">計分項目</th>
                <th scope="col">計算方式</th>
                <th scope="col">分數／重點</th>
              </tr>
            </thead>
            <tbody>
              {guide.scoring.rows.map((row) => (
                <tr key={row.category}>
                  <th scope="row">{row.category}</th>
                  <td>{row.howToScore}</td>
                  <td>{row.pointsNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs leading-6 text-ink-light">{guide.scoring.tiebreaker}</p>
      </section>
    </div>
  );
}

/**
 * Illustrated 5-step full sample turn walkthrough with clickable lightbox.
 */
export function BeginnerSampleTurn({ guide }: { guide: RuleBeginnerGuide }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [zoom, setZoom] = useState(100);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const focused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const scrollY = window.scrollY;
    const previousOverflow = document.body.style.overflow;

    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      focused?.focus({ preventScroll: true });
      if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
    };
  }, [open]);

  useEffect(() => {
    scrollerRef.current?.scrollTo?.(0, 0);
  }, [selected]);

  const steps = guide.sampleTurnSteps;
  const active = steps[selected] ?? steps[0];

  function openStepLightbox(index: number) {
    setSelected(index);
    setZoom(100);
    setOpen(true);
  }

  return (
    <section
      id="sample-turn"
      data-testid="beginner-sample-turn"
      className="knowledge-dossier my-6 scroll-mt-24"
      aria-labelledby="sample-turn-heading"
    >
      <p className="knowledge-eyebrow flex items-center gap-1.5">
        <Footprints size={13} aria-hidden="true" />
        <span>EXAMPLE TURN WALKTHROUGH</span>
      </p>
      <h2 id="sample-turn-heading" className="mt-1 font-heading text-xl font-bold text-ink">
        {guide.sampleTurnTitle}
      </h2>
      <p className="mt-2 max-w-prose text-sm leading-7 text-ink-light">
        {guide.sampleTurnIntro}
      </p>

      <ol className="mt-4 space-y-4">
        {steps.map((step, index) => (
          <li
            key={step.stepNumber}
            className="beginner-sample-step"
            data-sample-step={step.stepNumber}
          >
            <div className="min-w-0 space-y-2">
              <div className="flex items-start gap-3">
                <span className="knowledge-chapter-numeral" aria-hidden="true">
                  {String(step.stepNumber).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading text-base font-bold text-ink">
                    {step.title}
                  </h3>
                  <p className="text-xs font-medium text-ink-light">{step.subtitle}</p>
                </div>
              </div>
              <p className="text-sm leading-7 text-ink">{step.summary}</p>
              {step.tip && (
                <p className="beginner-step-tip text-xs leading-6 text-ink-light">
                  <strong>提醒：</strong>
                  {step.tip}
                </p>
              )}
            </div>

            <figure className="inline-visual-term-card shrink-0">
              <button
                type="button"
                onClick={() => openStepLightbox(index)}
                className="inline-visual-preview-btn"
                aria-label={`放大檢視範例步驟 ${step.stepNumber}：${step.imageCaption}`}
              >
                <div className="inline-visual-media-frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={step.imageSrc}
                    alt={step.imageAlt}
                    loading="lazy"
                    decoding="async"
                    className="beginner-sample-img"
                  />
                </div>
                <span className="inline-visual-zoom-badge" aria-hidden="true">
                  <Expand size={13} />
                  <span>放大</span>
                </span>
              </button>
              <figcaption className="inline-visual-caption">
                <span className="inline-visual-caption-text">{step.imageCaption}</span>
                <span className="inline-visual-meta">
                  <span className="inline-visual-kind-tag">步驟 {step.stepNumber}</span>
                  <span className="inline-visual-page-tag">PDF 第 {step.page} 頁</span>
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>

      {open && active && (
        <dialog
          ref={dialogRef}
          className="inline-visual-dialog"
          aria-label={`範例回合步驟 ${active.stepNumber} · 原書局部放大檢視`}
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === dialogRef.current) setOpen(false);
          }}
        >
          <div className="inline-visual-dialog-surface">
            <header className="inline-visual-dialog-header">
              <div className="min-w-0">
                <p className="inline-visual-dialog-eyebrow">
                  範例步驟 {active.stepNumber} / {steps.length} · PDF 第 {active.page} 頁
                </p>
                <strong className="inline-visual-dialog-title">
                  {active.title} — {active.imageCaption}
                </strong>
              </div>
              <button
                type="button"
                className="inline-visual-dialog-close"
                aria-label="關閉範例放大，返回閱讀"
                onClick={() => setOpen(false)}
              >
                <X size={18} aria-hidden="true" />
                <span>關閉</span>
              </button>
            </header>

            <div className="inline-visual-dialog-toolbar">
              <div className="inline-visual-dialog-nav" role="group" aria-label="切換範例步驟">
                <button
                  type="button"
                  aria-label="上一個步驟"
                  onClick={() => {
                    setSelected((prev) => (prev - 1 + steps.length) % steps.length);
                    setZoom(100);
                  }}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span className="inline-visual-dialog-counter">
                  {selected + 1} / {steps.length}
                </span>
                <button
                  type="button"
                  aria-label="下一個步驟"
                  onClick={() => {
                    setSelected((prev) => (prev + 1) % steps.length);
                    setZoom(100);
                  }}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="inline-visual-dialog-zoom" role="group" aria-label="圖片縮放">
                <button
                  type="button"
                  disabled={zoom <= 100}
                  aria-label="縮小圖片"
                  onClick={() => setZoom((value) => Math.max(100, value - 50))}
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <output aria-live="polite">{zoom}%</output>
                <button
                  type="button"
                  disabled={zoom >= 250}
                  aria-label="放大圖片"
                  onClick={() => setZoom((value) => Math.min(250, value + 50))}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={scrollerRef}
              className="inline-visual-dialog-scroller"
              tabIndex={0}
              role="region"
              aria-label="範例圖放大檢視區"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.imageSrc}
                alt={active.imageAlt}
                style={
                  zoom === 100
                    ? { maxWidth: "100%", width: "auto", height: "auto" }
                    : { width: `${zoom}%`, maxWidth: "none", height: "auto" }
                }
              />
            </div>

            <footer className="inline-visual-dialog-footer">
              <span>點擊圖片外圍或按 Esc 鍵即可返回原閱讀位置</span>
            </footer>
          </div>
        </dialog>
      )}
    </section>
  );
}
