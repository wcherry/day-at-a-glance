import { useLayoutEffect, useRef } from 'react';

/**
 * Makes `text` as large as its box allows, between two sizes in pixels. The box must have a height of its own.
 * `content` is for text that changes while it is shown: it is fitted again when that does. */
export function useFitText(max: number, min: number, content?: string) {
  const box = useRef<HTMLDivElement>(null), text = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!box.current || !text.current) return;
    const outer = box.current, inner = text.current;
    const fit = () => {
      let size = max;
      const set = () => { inner.style.fontSize = `${size}px`; };
      set();
      while (size > min && (inner.offsetHeight > outer.clientHeight || inner.scrollWidth > outer.clientWidth)) { size = Math.max(min, size - 2); set(); }
    };
    fit();
    // The box, whose size the text does not change.
    const watch = new ResizeObserver(fit);
    watch.observe(outer);
    let live = true;
    void document.fonts?.ready.then(() => { if (live) fit(); });
    return () => { live = false; watch.disconnect(); };
  }, [max, min, content]);
  return { box, text };
}
