"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Images, Minus, Plus, X } from "lucide-react";
import {
  getInlineRuleVisuals,
  INLINE_VISUAL_KIND_LABELS,
  type InlineRuleVisual,
} from "@/lib/rule-inline-visuals";

function VisualFigure({
  visual,
  variant,
  onOpen,
}: {
  visual: InlineRuleVisual;
  variant: "term" | "rule";
  onOpen: () => void;
}) {
  const kindLabel = INLINE_VISUAL_KIND_LABELS[visual.kind];

  return (
    <figure
      className={
        variant === "term" ? "inline-visual-term-card" : "inline-visual-rule-card"
      }
      data-testid="inline-rule-visual-card"
    >
      <button
        type="button"
        onClick={onOpen}
        className="inline-visual-preview-btn"
        aria-label={`放大檢視 ${visual.caption}`}
      >
        <div className="inline-visual-media-frame">
          {/* Local static cropped WebP visuals under public/knowledge/visuals/ */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={visual.src}
            alt={visual.alt}
            loading="lazy"
            decoding="async"
            className={
              variant === "term" ? "inline-visual-term-img" : "inline-visual-rule-img"
            }
          />
        </div>
        <span className="inline-visual-zoom-badge" aria-hidden="true">
          <Expand size={13} />
          <span>放大</span>
        </span>
      </button>
      <figcaption className="inline-visual-caption">
        <span className="inline-visual-caption-text">{visual.caption}</span>
        <span className="inline-visual-meta">
          <span className="inline-visual-kind-tag">{kindLabel}</span>
          <span className="inline-visual-page-tag">PDF 第 {visual.page} 頁</span>
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * GitBook-style inline cropped rulebook visuals for glossary terms (`TERM-*`)
 * and rule blocks (`RULE-*`) with an accessible zoom lightbox.
 */
export default function InlineRuleVisuals({
  gameId,
  blockId,
  variant = "rule",
}: {
  gameId: string;
  blockId: string;
  variant?: "term" | "rule";
}) {
  const visuals = getInlineRuleVisuals(gameId, blockId);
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

  if (!visuals.length) return null;

  const active = visuals[selected] ?? visuals[0];

  function openLightbox(index: number) {
    setSelected(index);
    setZoom(100);
    setOpen(true);
  }

  return (
    <>
      {variant === "term" ? (
        <div
          className="inline-visuals-term-list"
          aria-label="術語圖文對照"
          data-testid="inline-term-visuals"
        >
          {visuals.map((visual, index) => (
            <VisualFigure
              key={`${visual.src}:${index}`}
              visual={visual}
              variant="term"
              onOpen={() => openLightbox(index)}
            />
          ))}
        </div>
      ) : (
        <section
          className="inline-visuals-rule-block"
          aria-label="圖文對照圖解"
          data-testid="inline-rule-visuals"
        >
          <header className="inline-visuals-rule-header">
            <span className="inline-visuals-rule-title">
              <Images size={15} aria-hidden="true" />
              <span>圖文對照</span>
            </span>
            <span className="inline-visuals-rule-hint">
              {visuals.length} 張局部圖解 · 點圖放大
            </span>
          </header>
          <div
            className={`inline-visuals-rule-grid ${
              visuals.length === 1 ? "is-single" : "is-multi"
            }`}
          >
            {visuals.map((visual, index) => (
              <VisualFigure
                key={`${visual.src}:${index}`}
                visual={visual}
                variant="rule"
                onOpen={() => openLightbox(index)}
              />
            ))}
          </div>
        </section>
      )}

      {open && active && (
        <dialog
          ref={dialogRef}
          className="inline-visual-dialog"
          aria-label={`${active.caption} · 原書局部放大檢視`}
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === dialogRef.current) setOpen(false);
          }}
        >
          <div className="inline-visual-dialog-surface">
            <header className="inline-visual-dialog-header">
              <div className="min-w-0">
                <p className="inline-visual-dialog-eyebrow">
                  {INLINE_VISUAL_KIND_LABELS[active.kind]} · PDF 第 {active.page} 頁
                </p>
                <strong className="inline-visual-dialog-title">
                  {active.caption}
                </strong>
              </div>
              <button
                type="button"
                className="inline-visual-dialog-close"
                aria-label="關閉圖文放大，返回閱讀"
                onClick={() => setOpen(false)}
              >
                <X size={18} aria-hidden="true" />
                <span>關閉</span>
              </button>
            </header>

            <div className="inline-visual-dialog-toolbar">
              {visuals.length > 1 ? (
                <div className="inline-visual-dialog-nav" role="group" aria-label="切換圖解">
                  <button
                    type="button"
                    aria-label="上一張圖解"
                    onClick={() => {
                      setSelected((prev) => (prev - 1 + visuals.length) % visuals.length);
                      setZoom(100);
                    }}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  <span className="inline-visual-dialog-counter">
                    {selected + 1} / {visuals.length}
                  </span>
                  <button
                    type="button"
                    aria-label="下一張圖解"
                    onClick={() => {
                      setSelected((prev) => (prev + 1) % visuals.length);
                      setZoom(100);
                    }}
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <span />
              )}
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
              aria-label="圖文放大檢視區"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.src}
                alt={active.alt}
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
    </>
  );
}
