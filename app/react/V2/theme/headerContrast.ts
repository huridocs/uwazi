import { checkContrast, parseColorToHex } from '#shared/utils/contrast.js';
import { HEADER_ACCENT_KEY } from './themeChromeOverrides.js';

const CSS_VAR = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/;

type ThemeColors = Record<string, string | undefined>;

const resolveThemeColor = (
  value: string | undefined,
  colors: ThemeColors,
  seen: ReadonlySet<string> = new Set()
): string | undefined => {
  const hex = value ? (parseColorToHex(value) ?? undefined) : undefined;
  if (hex || !value) return hex;
  const match = CSS_VAR.exec(value.trim());
  const name = match?.[1];
  const fallback = match?.[2]?.trim();
  const follow = Boolean(name && !seen.has(name));
  const nextSeen = follow && name ? new Set([...seen, name]) : seen;
  const linked = follow && name ? resolveThemeColor(colors[name], colors, nextSeen) : undefined;
  return linked ?? (fallback ? resolveThemeColor(fallback, colors, nextSeen) : undefined);
};

const pairColor = (colors: ThemeColors, key: string, fallbackKey: string) =>
  resolveThemeColor(colors[key], colors) ?? resolveThemeColor(colors[fallbackKey], colors);

const HEADER_CONTRAST_PAIRS = [
  {
    id: 'header-text',
    label: 'Header bar text',
    background: '--color-theme-chrome-app-bar',
    foreground: '--color-theme-chrome-app-bar-fg',
  },
  {
    id: 'header-buttons',
    label: 'Header bar hover background',
    background: '--color-theme-chrome-app-bar-hover',
    foreground: '--color-theme-chrome-app-bar-fg',
  },
  {
    id: 'header-chip-hover',
    label: 'Header chip hover',
    background: '--header-chip-hover',
    foreground: '--color-theme-chrome-app-bar-fg-hover',
  },
  {
    id: 'header-active',
    label: 'Header bar active background',
    background: '--color-theme-chrome-app-bar-active',
    foreground: '--color-theme-chrome-app-bar-fg-hover',
  },
  {
    id: 'header-accent',
    label: 'Header bar active link',
    background: '--color-theme-chrome-app-bar-hover',
    foreground: HEADER_ACCENT_KEY,
  },
] as const;

const headerContrastChecks = (colors: ThemeColors) =>
  HEADER_CONTRAST_PAIRS.map(pair => ({
    id: pair.id,
    label: pair.label,
    result: checkContrast(
      pairColor(colors, pair.background, '--color-theme-chrome-app-bar') ?? '#000000',
      pairColor(colors, pair.foreground, '--color-theme-chrome-app-bar-fg') ?? '#FFFFFF'
    ),
  }));

export { headerContrastChecks };
