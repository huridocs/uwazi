const themeChoiceSelectedClass = 'border-primary-600 ring-1 ring-primary-500/25';
const themeChoiceIdleClass = 'hover:border-gray-300';
const themeChoiceIdleBorder =
  'color-mix(in srgb, var(--color-theme-border-default) 70%, transparent)';

const themeChoiceCardClass = (selected: boolean) =>
  selected ? themeChoiceSelectedClass : themeChoiceIdleClass;

export { themeChoiceCardClass, themeChoiceIdleBorder };
