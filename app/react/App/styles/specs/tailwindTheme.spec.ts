import { readFileSync } from 'node:fs';
import { describe, expect, it } from '@jest/globals';

const theme = readFileSync('app/react/App/styles/tailwind.css', 'utf8');
const inputField = readFileSync('app/react/V2/Components/Forms/InputField.tsx', 'utf8');

const headerBlock = () =>
  theme.slice(
    theme.indexOf('/* Header bar:'),
    theme.indexOf(".tw-content nav[aria-label='Settings navigation']")
  );

describe('tailwind @theme carbon', () => {
  it('uses a class-based dark variant on .tw-content', () => {
    expect(theme).toContain('@custom-variant dark (&:where(.dark, .dark *));');
  });

  it('rebinds @theme color aliases on .tw-content so :root light fallbacks are not the only definition', () => {
    const contentBlock = theme.match(/\.tw-content \{[\s\S]*?\n\}/)?.[0] ?? '';
    [
      '--color-ink:',
      '--color-paper:',
      '--color-carbon:',
      '--color-ink-tertiary:',
      '--color-warm:',
      '--color-border:',
    ].forEach(token => expect(contentBlock).toContain(token));
  });

  it('registers --color-carbon with the carbon utility fallback', () => {
    expect(theme).toMatch(/--color-carbon:\s*var\(--color-theme-accent-supporting,\s*#00b4f0\);/);
    expect(theme).toContain('@utility text-carbon');
    expect(theme).toContain('@utility bg-carbon');
    expect(theme).toContain('@utility border-carbon');
  });

  it('keeps InputField carbon opacity rings', () => {
    expect(inputField).toContain('ring-carbon/20');
  });

  it('paints utility chips with warm rest, parchment hover, and a focus ring', () => {
    const header = headerBlock();
    const chip = header.slice(header.indexOf('.header-bar-button,'));
    expect(chip).toContain('var(--color-theme-chrome-app-bar-hover, var(--color-theme-bg-warm))');
    expect(chip).toContain('var(--header-chip-hover)');
    expect(chip).toContain('--color-theme-chrome-app-bar-active');
    expect(chip).toContain('.header-bar-button-active:hover');
    expect(chip).toContain('.header-bar-button-active:focus-visible');
    expect(chip).toContain('outline: 2px solid');
    expect(chip).not.toContain('97.26%');
    expect(chip).not.toMatch(/#[0-9a-fA-F]{3,8}|rgb\(/);
  });

  it('keeps header link reset rules for non-legacy presets', () => {
    const header = headerBlock();
    expect(header).toContain("[data-theme-preset='legacy']");
    expect(header).toContain('text-decoration: none');
    expect(header).toContain("nav[aria-label='Settings navigation']");
    expect(header).toContain('.settings-nav-link');
  });

  it('paints the themed beacon via CSS vars outside the header as well', () => {
    expect(theme).toContain(".beacon-themed button[data-testid='status-dot']");
    expect(theme).toContain('var(--beacon-pill-rest)');
    expect(theme).toContain('var(--beacon-pill-open)');
  });

  it('keeps collection menu links transparent at rest with accent current and chrome-open triggers', () => {
    const header = headerBlock();
    expect(header).toContain('nav[data-menu-align] .header-bar-button');
    expect(header).toMatch(
      /nav\[data-menu-align\]\s+\.header-bar-button\s*\{[^}]*background-color:\s*transparent/
    );
    expect(header).toMatch(
      /nav\[data-menu-align\]\s+\.header-bar-button:hover[^}]*background-color:\s*var\(--color-theme-chrome-app-bar-hover\)/
    );
    expect(header).toMatch(
      /nav\[data-menu-align\]\s+a\.header-bar-button-active\s*\{[^}]*background-color:\s*transparent/
    );
    expect(header).toContain('a.header-bar-button-active::after');
    expect(header).toMatch(
      /nav\[data-menu-align\]\s+button\.header-bar-button-active\s*\{[^}]*background-color:\s*var\(--color-theme-chrome-app-bar-hover\)/
    );
  });

  it('does not pin Design utilities to light hex fallbacks', () => {
    const body = (name: string) =>
      theme.match(new RegExp(`@utility ${name} \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? '';
    [
      'bg-paper',
      'bg-parchment',
      'bg-warm',
      'bg-vellum',
      'bg-ink',
      'bg-ink-70',
      'bg-warm-30',
      'text-ink',
      'text-ink-secondary',
      'text-ink-tertiary',
      'text-ink-muted',
      'border-border',
      'border-border-40',
    ].forEach(name => expect(body(name)).not.toMatch(/#[0-9a-fA-F]{3,8}/));
  });
});
