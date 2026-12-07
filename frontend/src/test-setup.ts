// jsdom has no layout engine; chart dimensions are verified in Google Chrome.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
