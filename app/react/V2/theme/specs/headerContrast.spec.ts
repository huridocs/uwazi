import { headerContrastChecks } from '../headerContrast.js';
import { headerCompanionsFromBar } from '../themeChromeOverrides.js';

describe('headerContrastChecks', () => {
  it('flags light header text on a light bar', () => {
    const checks = headerContrastChecks({
      '--color-theme-chrome-app-bar': '#FFFFFF',
      '--color-theme-chrome-app-bar-fg': '#F5F5F5',
      '--color-theme-chrome-app-bar-hover': '#FFFFFF',
      '--header-chip-hover': '#FFFFFF',
      '--color-theme-chrome-app-bar-active': '#FFFFFF',
    });
    expect(checks.find(check => check.id === 'header-text')?.result.passesAA).toBe(false);
  });

  it('passes dark header text on a light bar', () => {
    const checks = headerContrastChecks({
      '--color-theme-chrome-app-bar': '#FFFFFF',
      '--color-theme-chrome-app-bar-fg': '#101828',
      '--color-theme-chrome-app-bar-hover': '#F9FAFB',
      '--header-chip-hover': '#F3F4F6',
      '--color-theme-chrome-app-bar-active': '#F3F4F6',
      '--color-theme-chrome-app-bar-accent': '#101828',
    });
    expect(checks.every(check => check.result.passesAA)).toBe(true);
  });

  it('checks resting chip text and accent against the rest fill', () => {
    const companions = headerCompanionsFromBar('#4A5568');
    const checks = headerContrastChecks({
      '--color-theme-chrome-app-bar': '#4A5568',
      ...companions,
      '--color-theme-chrome-app-bar-accent': companions['--color-theme-chrome-app-bar-fg'],
    });
    expect(checks.find(check => check.id === 'header-buttons')?.result.passesAA).toBe(true);
    expect(checks.find(check => check.id === 'header-accent')?.result.passesAA).toBe(true);
  });
});
