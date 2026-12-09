type MenuAlign = 'start' | 'center' | 'end';
type FitResult = { count: number; padLeft: number; padRight: number };

type FoldInput = {
  widths: number[];
  moreWidth: number;
  gap: number;
  space: number;
};

const itemSpans = (widths: number[], gap: number) => {
  const spans = [0];
  widths.forEach((width, index) => {
    spans.push(spans[index] + width + (index > 0 ? gap : 0));
  });
  return spans;
};

const measuredWidth = ({
  spans,
  moreWidth,
  gap,
  count,
  includeMore,
}: {
  spans: number[];
  moreWidth: number;
  gap: number;
  count: number;
  includeMore: boolean;
}) => {
  if (count === 0) return includeMore ? moreWidth : 0;
  const width = spans[count] ?? 0;
  return includeMore ? width + gap + moreWidth : width;
};

const foldTo = ({ widths, moreWidth, gap, space }: FoldInput) => {
  const spans = itemSpans(widths, gap);
  for (let candidate = widths.length; candidate >= 0; candidate -= 1) {
    const includeMore = candidate < widths.length;
    if (measuredWidth({ spans, moreWidth, gap, count: candidate, includeMore }) <= space) {
      return { count: candidate };
    }
  }
  return { count: 0 };
};

const centrePads = ({
  widths,
  moreWidth,
  gap,
  available,
  bar,
  wrap,
}: {
  widths: number[];
  moreWidth: number;
  gap: number;
  available: number;
  bar: DOMRect;
  wrap: DOMRect;
}): FitResult => {
  const lean = Math.round(bar.right - wrap.right - (wrap.left - bar.left));
  const leanAbs = Math.abs(lean);
  const full = foldTo({ widths, moreWidth, gap, space: available });
  const centred = foldTo({ widths, moreWidth, gap, space: available - leanAbs });
  const keep = centred.count * 2 >= widths.length;
  if (!keep) {
    return { count: full.count, padLeft: 0, padRight: 0 };
  }
  return {
    count: centred.count,
    padLeft: lean > 0 ? leanAbs : 0,
    padRight: lean > 0 ? 0 : leanAbs,
  };
};

const fitMenuLinks = ({
  widths,
  moreWidth,
  gap,
  available,
  align,
  bar,
  wrap,
}: {
  widths: number[];
  moreWidth: number;
  gap: number;
  available: number;
  align: MenuAlign;
  bar?: DOMRect;
  wrap?: DOMRect;
}): FitResult => {
  if (align === 'center' && bar && wrap) {
    return centrePads({ widths, moreWidth, gap, available, bar, wrap });
  }
  return {
    count: foldTo({ widths, moreWidth, gap, space: available }).count,
    padLeft: 0,
    padRight: 0,
  };
};

export { fitMenuLinks };
export type { FitResult, MenuAlign };
