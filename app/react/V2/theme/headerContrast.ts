import { checkContrast } from '#shared/utils/contrast.js';
import { HEADER_ACCENT_KEY } from './themeChromeOverrides.js';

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

const headerContrastChecks = (colors: Record<string, string | undefined>) =>
  HEADER_CONTRAST_PAIRS.map(pair => ({
    id: pair.id,
    label: pair.label,
    result: checkContrast(
      colors[pair.background] ?? colors['--color-theme-chrome-app-bar'] ?? '#000000',
      colors[pair.foreground] ?? colors['--color-theme-chrome-app-bar-fg'] ?? '#FFFFFF'
    ),
  }));

export { headerContrastChecks };
