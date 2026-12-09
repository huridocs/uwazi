import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOBILE_VIEW_MAX_WIDTH, useIsMobile } from '#app/V2/CustomHooks/useIsMobile.js';

const useIsomorphicLayoutEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect;

const useCompactBar = () => {
  const viewportMobile = Boolean(useIsMobile());
  const barRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(viewportMobile);

  useIsomorphicLayoutEffect(() => {
    const element = barRef.current;
    if (!element) return undefined;
    const measure = () => {
      const width = element.clientWidth;
      if (width <= 0) return;
      const next = width <= MOBILE_VIEW_MAX_WIDTH;
      setIsMobile(prev => (prev === next ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element, { box: 'border-box' });
    return () => observer.disconnect();
  }, []);

  return { barRef, isMobile };
};

export { useCompactBar };
