import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fitMenuLinks, type MenuAlign } from './menuFit.js';

const useIsomorphicLayoutEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect;
const GAP = 8;

const childWidths = (measure: HTMLElement, itemCount: number) =>
  Array.from(measure.children)
    .slice(0, itemCount)
    .filter((child): child is HTMLElement => child instanceof HTMLElement)
    .map(child => child.offsetWidth);

const scheduleFrame = (frameRef: { current: number }, run: () => void) => {
  if (typeof cancelAnimationFrame === 'undefined') {
    run();
    return;
  }
  cancelAnimationFrame(frameRef.current);
  frameRef.current = requestAnimationFrame(run);
};

const observeMenuFit = ({
  container,
  measure,
  onResize,
  frameRef,
}: {
  container: Element | null;
  measure: Element | null;
  onResize: () => void;
  frameRef: { current: number };
}) => {
  if (typeof ResizeObserver === 'undefined') return undefined;
  const observer = new ResizeObserver(onResize);
  if (container) observer.observe(container, { box: 'border-box' });
  if (measure) observer.observe(measure, { box: 'border-box' });
  return () => {
    observer.disconnect();
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(frameRef.current);
  };
};

const useMenuFit = ({
  itemCount,
  measureKey,
  endOverlapPx,
  align,
}: {
  itemCount: number;
  measureKey: string;
  endOverlapPx: number;
  align: MenuAlign;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<Element | null>(null);
  const frameRef = useRef(0);
  const [fit, setFit] = useState({
    visibleCount: 0,
    hasMeasured: false,
    pad: { left: 0, right: 0 },
  });

  const recompute = useCallback(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;
    if (container.clientWidth <= 0) return;
    const centred = align === 'center';
    if (centred && !barRef.current) barRef.current = container.closest('[data-uwazi-header]');
    const next = fitMenuLinks({
      widths: childWidths(measure, itemCount),
      moreWidth: moreRef.current?.offsetWidth ?? 0,
      gap: GAP,
      available: container.clientWidth + endOverlapPx,
      align,
      bar: centred ? barRef.current?.getBoundingClientRect() : undefined,
      wrap: centred ? container.getBoundingClientRect() : undefined,
    });
    setFit(prev =>
      prev.visibleCount === next.count &&
      prev.pad.left === next.padLeft &&
      prev.pad.right === next.padRight &&
      prev.hasMeasured
        ? prev
        : {
            visibleCount: next.count,
            hasMeasured: true,
            pad: { left: next.padLeft, right: next.padRight },
          }
    );
  }, [align, endOverlapPx, itemCount]);

  const scheduleRecompute = useCallback(() => scheduleFrame(frameRef, recompute), [recompute]);

  useIsomorphicLayoutEffect(() => {
    barRef.current = null;
    recompute();
    return observeMenuFit({
      container: containerRef.current,
      measure: measureRef.current,
      onResize: scheduleRecompute,
      frameRef,
    });
  }, [recompute, scheduleRecompute, measureKey]);

  return {
    containerRef,
    measureRef,
    moreRef,
    visibleCount: fit.visibleCount,
    hasMeasured: fit.hasMeasured,
    pad: fit.pad,
  };
};

export { useMenuFit };
