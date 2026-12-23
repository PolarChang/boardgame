import '@testing-library/jest-dom';

// jsdom has no media-query evaluator. Tests can override this default with vi.stubGlobal.
if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (media: string): MediaQueryList => {
      const target = new window.EventTarget();
      const query = Object.assign(target, {
        media,
        matches: false,
        onchange: null as MediaQueryList['onchange'],
        addListener(listener: ((event: MediaQueryListEvent) => void) | null) {
          target.addEventListener('change', listener as EventListener | null);
        },
        removeListener(listener: ((event: MediaQueryListEvent) => void) | null) {
          target.removeEventListener('change', listener as EventListener | null);
        },
      });
      target.addEventListener('change', event => {
        const change = event as MediaQueryListEvent;
        if (typeof change.matches === 'boolean') query.matches = change.matches;
        query.onchange?.call(query, change);
      });
      return query;
    },
  });
}
// jsdom has no native dialog implementation; browser QA covers focus trapping.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
}
