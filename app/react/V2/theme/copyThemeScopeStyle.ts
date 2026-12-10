import type { CSSProperties } from 'react';

type ThemeScopeStyle = CSSProperties & Record<string, string>;

const themeScopeElement = (from?: HTMLElement | null) => {
  if (typeof document === 'undefined') return null;
  return (
    from?.closest<HTMLElement>('.tw-content[data-theme-mode]') ||
    document.querySelector<HTMLElement>('.tw-content[data-theme-mode]') ||
    from?.closest<HTMLElement>('.tw-content') ||
    document.querySelector<HTMLElement>('.tw-content')
  );
};

const copyThemeScopeStyle = (from?: HTMLElement | null): ThemeScopeStyle => {
  const scope = themeScopeElement(from);
  if (!scope) return {};
  const copied: ThemeScopeStyle = {};
  const { style } = scope;
  for (let i = 0; i < style.length; i += 1) {
    const name = style.item(i);
    if (name.startsWith('--')) copied[name] = style.getPropertyValue(name);
  }
  copied.colorScheme = scope.classList.contains('dark') ? 'dark' : 'light';
  return copied;
};

export { copyThemeScopeStyle };
