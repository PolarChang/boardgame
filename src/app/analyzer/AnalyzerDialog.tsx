'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

export default function AnalyzerDialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => {
      if (typeof dialog.close === 'function') dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (ref.current) ref.current.scrollTop = 0;
  }, [title]);
  return <dialog className="an-dialog" ref={ref} aria-labelledby={id}
    onKeyDownCapture={event => {
      if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="an-dialog-top"><h2 id={id} ref={heading} tabIndex={-1}>{title}</h2><button type="button" aria-label="關閉" onClick={onClose}>關閉</button></div>
    {children}
  </dialog>;
}
