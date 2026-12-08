const HEADER_LAYOUT_KEY = '__headerLayout';
const HEADER_HEIGHT_KEY = '__headerHeight';

const HEADER_LAYOUT_IDS = ['standard', 'menu-centred', 'menu-end', 'compact'] as const;
type HeaderLayout = (typeof HEADER_LAYOUT_IDS)[number];

const HEADER_HEIGHT_IDS = ['default', 'tall', 'extra-tall'] as const;
type HeaderHeight = (typeof HEADER_HEIGHT_IDS)[number];

const HEADER_LAYOUTS: { id: HeaderLayout; label: string; description: string }[] = [
  {
    id: 'standard',
    label: 'Standard',
    description:
      'Logo and the collection menu at the start, utilities at the end. The default arrangement.',
  },
  {
    id: 'menu-centred',
    label: 'Menu centred',
    description:
      "Logo at the start, the collection's menu centred in the bar, utilities at the end.",
  },
  {
    id: 'menu-end',
    label: 'Menu at end',
    description: "Logo at the start; the collection's menu, then the utilities, at the end.",
  },
  {
    id: 'compact',
    label: 'Compact',
    description:
      "A shorter bar: the collection's menu after the logo at a smaller size, utilities at the end.",
  },
];

const HEADER_HEIGHTS: { id: HeaderHeight; label: string; rem: number; px: number }[] = [
  { id: 'default', label: 'Default', rem: 3.25, px: 52 },
  { id: 'tall', label: 'Tall', rem: 4.5, px: 72 },
  { id: 'extra-tall', label: 'Extra tall', rem: 5.5, px: 88 },
];

const COMPACT_HEIGHT_REM = 2.5;
const COMPACT_HEIGHT_PX = 40;

const isHeaderLayout = (value: unknown): value is HeaderLayout =>
  HEADER_LAYOUT_IDS.some(id => id === value);

const headerLayoutFrom = (value: unknown): HeaderLayout => {
  if (isHeaderLayout(value)) return value;
  if (value === 'centred') return 'menu-centred';
  return 'standard';
};

const headerLayoutOf = (vars: Record<string, string | undefined> | undefined): HeaderLayout =>
  headerLayoutFrom(vars?.[HEADER_LAYOUT_KEY]);

const withHeaderLayout = <T extends Record<string, string | undefined>>(
  vars: T,
  layout: HeaderLayout
): T => {
  const next = { ...vars };
  delete next[HEADER_LAYOUT_KEY];
  return layout === 'standard' ? next : { ...next, [HEADER_LAYOUT_KEY]: layout };
};

const headerHeightFrom = (value: unknown): HeaderHeight =>
  HEADER_HEIGHT_IDS.find(id => id === value) ?? 'default';

const headerHeightOf = (vars: Record<string, string | undefined> | undefined): HeaderHeight =>
  headerHeightFrom(vars?.[HEADER_HEIGHT_KEY]);

const withHeaderHeight = <T extends Record<string, string | undefined>>(
  vars: T,
  height: HeaderHeight
): T => {
  const next = { ...vars };
  delete next[HEADER_HEIGHT_KEY];
  return height === 'default' ? next : { ...next, [HEADER_HEIGHT_KEY]: height };
};

const drawnHeaderHeight = (layout: HeaderLayout, height: HeaderHeight): HeaderHeight =>
  layout === 'compact' ? 'default' : height;

const headerHeightRem = (layout: HeaderLayout, height: HeaderHeight): number =>
  layout === 'compact'
    ? COMPACT_HEIGHT_REM
    : (HEADER_HEIGHTS.find(item => item.id === height)?.rem ?? 3.25);

export {
  HEADER_LAYOUT_KEY,
  HEADER_HEIGHT_KEY,
  HEADER_LAYOUT_IDS,
  HEADER_HEIGHT_IDS,
  HEADER_LAYOUTS,
  HEADER_HEIGHTS,
  COMPACT_HEIGHT_REM,
  COMPACT_HEIGHT_PX,
  headerLayoutFrom,
  headerLayoutOf,
  withHeaderLayout,
  headerHeightFrom,
  headerHeightOf,
  withHeaderHeight,
  drawnHeaderHeight,
  headerHeightRem,
};
export type { HeaderLayout, HeaderHeight };
