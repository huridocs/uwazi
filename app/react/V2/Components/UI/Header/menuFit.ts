type MenuAlign = 'start' | 'center' | 'end';
type FitResult = { count: number; padLeft: number; padRight: number };

type FoldInput = {
  widths: number[];
  moreWidth: number;
  gap: number;
  space: number;
};

const itemsWidth = (widths: number[], gap: number, count: number) =>
  widths.slice(0, count).reduce((sum, width, index) => sum + width + (index > 0 ? gap : 0), 0);

const measuredWidth = ({
  widths,
  moreWidth,
  gap,
  count,
  includeMore,
}: {
  widths: number[];
  moreWidth: number;
  gap: number;
  count: number;
  includeMore: boolean;
}) => {
  if (count === 0) return includeMore ? moreWidth : 0;
  const width = itemsWidth(widths, gap, count);
  return includeMore ? width + gap + moreWidth : width;
};

const foldTo = ({ widths, moreWidth, gap, space }: FoldInput) => {
  let count = 0;
  for (let candidate = widths.length; candidate >= 0; candidate -= 1) {
    const includeMore = candidate < widths.length;
    if (measuredWidth({ widths, moreWidth, gap, count: candidate, includeMore }) <= space) {
      count = candidate;
      break;
    }
  }
  return {
    count,
    used: measuredWidth({
      widths,
      moreWidth,
      gap,
      count,
      includeMore: count < widths.length,
    }),
  };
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
  const full = foldTo({ widths, moreWidth, gap, space: available });
  const centred = foldTo({ widths, moreWidth, gap, space: available - Math.abs(lean) });
  const keep = centred.count * 2 >= widths.length;
  const count = keep ? centred.count : full.count;
  const used = keep ? centred.used : full.used;
  const nextPad = keep
    ? Math.abs(lean)
    : Math.min(Math.abs(lean), Math.max(0, Math.floor(available - used)));
  return {
    count,
    padLeft: lean > 0 ? nextPad : 0,
    padRight: lean > 0 ? 0 : nextPad,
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
  bar: DOMRect | undefined;
  wrap: DOMRect;
}): FitResult => {
  if (align === 'center' && bar) {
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
