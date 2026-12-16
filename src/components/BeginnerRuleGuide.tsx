"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Footprints,
  ListChecks,
  Minus,
  Plus,
  RotateCcw,
  Trophy,
  Users,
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

      {guide.coreLoop && guide.coreLoop.steps.length > 0 && (
        <div
          id="core-loop"
          data-testid="beginner-core-loop"
          className="beginner-core-loop scroll-mt-24"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-ink">
              {guide.coreLoop.title}
            </h3>
            {guide.coreLoop.sampleTurnLinkLabel && (
              <a
                href="#sample-turn"
                className="knowledge-link inline-flex min-h-11 items-center text-xs font-semibold underline"
              >
                {guide.coreLoop.sampleTurnLinkLabel}
              </a>
            )}
          </div>
          {guide.coreLoop.subtitle && (
            <p className="mt-1 text-xs leading-6 text-ink-light">
              {guide.coreLoop.subtitle}
            </p>
          )}
          <ol className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {guide.coreLoop.steps.map((step) => (
              <li
                key={step.stepNumber}
                className="beginner-core-loop-step"
              >
                <div className="flex items-center gap-2">
                  <span className="beginner-core-loop-badge">
                    {step.stepNumber}
                  </span>
                  <strong className="text-sm font-bold text-ink">
                    {step.title}
                  </strong>
                </div>
                <p className="mt-1.5 text-xs leading-6 text-ink-light">
                  {step.summary}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/**
 * Structured 2-part numbered setup (Shared Board vs Each Player) with optional
 * interactive player-count switcher (2/3/4 players), step-by-step walkthrough
 * (Prev/Next/Reset), and compact responsive end-game scoring table.
 */
export function BeginnerSetupAndScoring({
  guide,
  gameId,
  sourceHref,
}: {
  guide: RuleBeginnerGuide;
  gameId: string;
  sourceHref?: (page: number, blockId: string) => string;
}) {
  const variants = guide.setup.playerCountVariants ?? [];
  const [selectedPlayers, setSelectedPlayers] = useState(
    variants[0]?.players ?? ""
  );
  const [stepMode, setStepMode] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [resetNotice, setResetNotice] = useState("");

  const activeVariant =
    variants.find((v) => v.players === selectedPlayers) ?? null;
  const missingSource = activeVariant && (
    activeVariant.missingSourceReason || !activeVariant.sourcePage ||
    !activeVariant.sourceBlockId?.trim()
  );
  const sharedSteps = missingSource ? [] : activeVariant
    ? activeVariant.sharedSteps
    : guide.setup.sharedSteps;
  const playerSteps = missingSource ? [] : activeVariant
    ? activeVariant.playerSteps
    : guide.setup.playerSteps;

  const combinedSteps = [
    ...sharedSteps.map((text, idx) => ({
      section: guide.setup.sharedTitle,
      localNumber: idx + 1,
      text,
    })),
    ...playerSteps.map((text, idx) => ({
      section: guide.setup.playerTitle,
      localNumber: idx + 1,
      text,
    })),
  ];

  function handleSelectPlayers(nextPlayers: string) {
    if (nextPlayers === selectedPlayers) return;
    setSelectedPlayers(nextPlayers);
    setActiveStepIndex(0);
    setCheckedSteps([]);
    setResetNotice(`已切換至 ${nextPlayers} 人局並重置設置進度。`);
  }

  function toggleChecked(stepIndex: number) {
    setCheckedSteps((prev) =>
      prev.includes(stepIndex)
        ? prev.filter((item) => item !== stepIndex)
        : [...prev, stepIndex]
    );
  }

  function resetSetupProgress() {
    setActiveStepIndex(0);
    setCheckedSteps([]);
    setResetNotice("已重設開局設置進度至第 1 步。");
  }

  const currentStep = combinedSteps[activeStepIndex] ?? combinedSteps[0];

  return (
    <div className="mt-6 space-y-6">
      <section
        id="beginner-setup"
        data-testid="beginner-setup"
        aria-labelledby="beginner-setup-heading"
        className="scroll-mt-24 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListChecks size={17} aria-hidden="true" className="text-brass" />
            <h3 id="beginner-setup-heading" className="font-heading text-base font-bold text-ink">
              開局設置（分區編號步驟）
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {variants.length > 0 && (
              <div
                className="beginner-pill-group"
                role="group"
                aria-label="選擇遊玩人數"
                data-testid="setup-player-switcher"
              >
                <span className="inline-flex items-center gap-1 px-2 text-xs text-ink-light">
                  <Users size={13} aria-hidden="true" />
                  <span>人數</span>
                </span>
                {variants.map((variant) => (
                  <button
                    key={variant.players}
                    type="button"
                    aria-pressed={selectedPlayers === variant.players}
                    onClick={() => handleSelectPlayers(variant.players)}
                    className={`beginner-pill-btn ${
                      selectedPlayers === variant.players ? "is-active" : ""
                    }`}
                  >
                    {variant.label}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={Boolean(missingSource)}
              aria-pressed={stepMode}
              onClick={() => {
                setStepMode((prev) => !prev);
                setActiveStepIndex(0);
              }}
              className="btn-euro min-h-11 rounded-lg px-3 text-xs"
            >
              {stepMode ? "顯示完整雙欄清單" : "切換逐步引導"}
            </button>
          </div>
        </div>

        {resetNotice && (
          <p role="status" className="text-xs text-ink-light" data-testid="setup-reset-status">
            {resetNotice}
          </p>
        )}

        {activeVariant && missingSource ? (
          <div className="rule-callout rule-callout-restriction space-y-2" data-testid="setup-missing-source">
            <p className="text-sm font-semibold text-ink">
              此人數分支暫缺對應原書來源：{activeVariant.missingSourceReason || "請先核對原書，暫停此分支引導。"}
            </p>
            {sourceHref && activeVariant.sourcePage && activeVariant.sourceBlockId?.trim() ? (
              <Link
                href={sourceHref(activeVariant.sourcePage, activeVariant.sourceBlockId)}
                className="knowledge-link inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-grid-line bg-parchment-light px-3 text-xs underline"
              >
                <BookOpen size={13} aria-hidden="true" />
                <span>開啟原書第 {activeVariant.sourcePage} 頁核對</span>
              </Link>
            ) : (
              <Link className="knowledge-link inline-flex min-h-11 items-center underline"
                href={`/knowledge/${encodeURIComponent(gameId)}/reader/source`}>
                開啟原書總覽
              </Link>
            )}
          </div>
        ) : stepMode && currentStep ? (
          <div className="beginner-setup-panel space-y-3" data-testid="setup-stepper-view">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="knowledge-stat-pill">
                <strong>{activeVariant?.label || "標準設置"}</strong> · 步驟{" "}
                <strong>
                  {activeStepIndex + 1} / {combinedSteps.length}
                </strong>
              </span>
              <span className="text-xs font-semibold text-ink-light">
                {currentStep.section}
              </span>
            </div>
            <div className="flex items-start gap-3">
              <span className="beginner-step-num" aria-hidden="true">
                {currentStep.localNumber}
              </span>
              <p className="text-sm leading-7 text-ink">{currentStep.text}</p>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-xs text-ink-light">
              <input
                type="checkbox"
                checked={checkedSteps.includes(activeStepIndex)}
                onChange={() => toggleChecked(activeStepIndex)}
              />
              <span>已完成這一步</span>
            </label>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={activeStepIndex <= 0}
                onClick={() => setActiveStepIndex((prev) => Math.max(0, prev - 1))}
                className="btn-euro min-h-11 rounded-lg px-3 text-xs"
              >
                ← 上一步
              </button>
              <button
                type="button"
                disabled={activeStepIndex >= combinedSteps.length - 1}
                onClick={() =>
                  setActiveStepIndex((prev) =>
                    Math.min(combinedSteps.length - 1, prev + 1)
                  )
                }
                className="btn-euro-primary min-h-11 rounded-lg px-3 text-xs"
              >
                下一步 →
              </button>
              <button
                type="button"
                onClick={resetSetupProgress}
                className="btn-euro inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>重來</span>
              </button>
              {sourceHref && activeVariant?.sourcePage && activeVariant.sourceBlockId && (
                <Link
                  href={sourceHref(activeVariant.sourcePage, activeVariant.sourceBlockId)}
                  className="knowledge-link ml-auto inline-flex min-h-11 items-center gap-1 text-xs underline"
                >
                  <BookOpen size={13} aria-hidden="true" />
                  <span>核對原書 p.{activeVariant.sourcePage}</span>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="beginner-setup-panel">
              <h4 className="text-sm font-bold text-ink">{guide.setup.sharedTitle}</h4>
              <ol className="beginner-numbered-list mt-3 space-y-2.5">
                {sharedSteps.map((step, index) => (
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
                {playerSteps.map((step, index) => (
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
        )}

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

  const [guidedStep, setGuidedStep] = useState<number | null>(null);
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

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-euro min-h-11 rounded-lg px-3 text-xs"
          aria-pressed={guidedStep !== null}
          onClick={() => setGuidedStep(guidedStep === null ? 0 : null)}>
          {guidedStep === null ? "切換逐步引導" : "全部展開"}
        </button>
        {guidedStep !== null && (
          <>
            <span role="status" className="knowledge-stat-pill">{guidedStep + 1} / {steps.length}</span>
            <button type="button" className="btn-euro min-h-11 rounded-lg px-3 text-xs"
              disabled={guidedStep === 0} onClick={() => setGuidedStep(guidedStep - 1)}>← 上一步</button>
            <button type="button" className="btn-euro min-h-11 rounded-lg px-3 text-xs"
              disabled={guidedStep === steps.length - 1} onClick={() => setGuidedStep(guidedStep + 1)}>下一步 →</button>
            <button type="button" className="btn-euro min-h-11 rounded-lg px-3 text-xs"
              onClick={() => setGuidedStep(0)}>重來</button>
          </>
        )}
      </div>
      <ol className="mt-4 space-y-4">
        {steps.map((step, index) => guidedStep !== null && index !== guidedStep ? null : (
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
              {step.stateDelta && (
                <div
                  data-testid="sample-turn-state-delta"
                  className="beginner-state-delta space-y-1.5 rounded-lg p-3"
                >
                  <p className="text-xs font-bold tracking-wide text-ink">
                    前後狀態變化：{step.stateDelta}
                  </p>
                  {step.stateDeltaNote && (
                    <p className="text-xs leading-5 text-ink-light">
                      {step.stateDeltaNote}
                    </p>
                  )}
                  {step.twoTurnNote && (
                    <p className="text-xs leading-5 text-ink-light">
                      {step.twoTurnNote}
                    </p>
                  )}
                </div>
              )}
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
