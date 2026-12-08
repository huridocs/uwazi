import type { CSSProperties } from 'react';

const themeChoiceSelectedClass = 'border-primary-600 ring-1 ring-primary-500/25';
const themeChoiceIdleClass = 'hover:border-gray-300';
const themeChoiceIdleBorder =
  'color-mix(in srgb, var(--color-theme-border-default) 70%, transparent)';
const themeChoiceSelectedFill =
  'bg-[color-mix(in_srgb,var(--color-theme-bg-muted)_55%,transparent)]';
const themeChoiceShellClass = 'flex min-w-0 flex-col gap-2 rounded-lg border p-2 text-left';

const themeChoiceCardClass = (selected: boolean, withFill = false) =>
  `${themeChoiceShellClass} ${selected ? themeChoiceSelectedClass : themeChoiceIdleClass}${
    selected && withFill ? ` ${themeChoiceSelectedFill}` : ''
  }`;

const themeChoiceCardStyle = (selected: boolean): CSSProperties => ({
  borderColor: selected ? undefined : themeChoiceIdleBorder,
  color: 'var(--color-theme-text-primary)',
});

export { themeChoiceCardClass, themeChoiceCardStyle, themeChoiceIdleBorder };
