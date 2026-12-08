import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fitMenuLinks, type MenuAlign } from './menuFit.js';

const useIsomorphicLayoutEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect;
const GAP = 8;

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
  const [visibleCount, setVisibleCount] = useState(0);
  const [hasMeasured, setHasMeasured] = useState(false);
  const [pad, setPad] = useState({ left: 0, right: 0 });

  const recompute = useCallback(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;
    const widths = Array.from(measure.children)
      .slice(0, itemCount)
      .map(child => (child as HTMLElement).offsetWidth);
    const centred = align === 'center';
    const fit = fitMenuLinks({
      widths,
      moreWidth: moreRef.current?.offsetWidth ?? 0,
      gap: GAP,
      available: container.clientWidth + endOverlapPx,
      align,
      bar: centred ? container.closest('[data-uwazi-header]')?.getBoundingClientRect() : undefined,
      wrap: centred ? container.getBoundingClientRect() : undefined,
    });
    setVisibleCount(prev => (prev === fit.count ? prev : fit.count));
    setPad(prev =>
      prev.left === fit.padLeft && prev.right === fit.padRight
        ? prev
        : { left: fit.padLeft, right: fit.padRight }
    );
    setHasMeasured(true);
  }, [align, endOverlapPx, itemCount]);

  useIsomorphicLayoutEffect(() => {
    recompute();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(recompute);
    if (containerRef.current) observer.observe(containerRef.current);
    if (measureRef.current) observer.observe(measureRef.current);
    return () => observer.disconnect();
  }, [recompute, measureKey]);

  return { containerRef, measureRef, moreRef, visibleCount, hasMeasured, pad };
};

export { useMenuFit };
