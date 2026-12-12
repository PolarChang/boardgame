"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  finalizeNumericDraft,
  isValidNumericDraft,
  parseNumericDraft,
  stepNumericDraft,
} from "@/lib/numeric-input";

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "min" | "max"> {
  value: number;
  onChange: (value: number) => void;
  fallback?: number;
  min?: number;
  max?: number;
  allowNegative?: boolean;
}

/**
 * Ergonomic integer input that allows clearing the field completely before
 * typing a new number, normalizing to `fallback` and `[min, max]` only on blur.
 */
export function NumericInput({
  value,
  onChange,
  fallback = 0,
  min,
  max,
  allowNegative,
  onBlur,
  onFocus,
  onKeyDown,
  inputMode,
  ...rest
}: NumericInputProps) {
  const canBeNegative = allowNegative ?? (min === undefined || min < 0);
  const [draft, setDraft] = useState<string>(() => String(value));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setDraft(String(value));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!isValidNumericDraft(raw, { allowNegative: canBeNegative })) {
      return;
    }
    setDraft(raw);
    const parsed = parseNumericDraft(raw, { allowNegative: canBeNegative });
    if (parsed !== null) {
      onChange(parsed);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    const finalized = finalizeNumericDraft(draft, {
      fallback,
      min,
      max,
      allowNegative: canBeNegative,
    });
    setDraft(String(finalized));
    if (finalized !== value) {
      onChange(finalized);
    }
    onBlur?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const delta = e.key === "ArrowUp" ? 1 : -1;
      const stepped = stepNumericDraft(draft, delta, {
        fallback,
        min,
        max,
        allowNegative: canBeNegative,
      });
      setDraft(String(stepped));
      if (stepped !== value) {
        onChange(stepped);
      }
    }
    onKeyDown?.(e);
  };

  const currentNumber = parseNumericDraft(draft, { allowNegative: canBeNegative });

  return (
    <input
      {...rest}
      type="text"
      role="spinbutton"
      aria-valuenow={currentNumber ?? undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      inputMode={inputMode ?? (canBeNegative ? "text" : "numeric")}
      value={draft}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    />
  );
}
