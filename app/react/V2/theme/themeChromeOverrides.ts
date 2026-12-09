import { checkContrast, getRelativeLuminanceFromHex, mixHex } from '#shared/utils/contrast.js';
import { sameHex } from './themePaletteSort.js';

const HEADER_BAR_KEY = '--color-theme-chrome-app-bar' as const;
const HEADER_ACCENT_KEY = '--color-theme-chrome-app-bar-accent' as const;
const HEADER_ACCENT_FILE_KEY = '__headerAccent' as const;

const CHROME_OVERRIDE_VAR_KEYS = [
  HEADER_BAR_KEY,
  '--color-theme-chrome-app-bar-fg',
  '--color-theme-chrome-app-bar-fg-hover',
  '--color-theme-chrome-app-bar-hover',
  '--color-theme-chrome-app-bar-active',
  '--color-theme-chrome-app-bar-separator',
  HEADER_ACCENT_KEY,
  '--color-theme-chrome-settings-rail-bg',
  '--color-theme-chrome-settings-nav-item-active-bg',
] as const;

const HEADER_CHROME_VAR_KEYS = [
  HEADER_BAR_KEY,
  '--color-theme-chrome-app-bar-fg',
  '--color-theme-chrome-app-bar-fg-hover',
  '--color-theme-chrome-app-bar-hover',
  '--color-theme-chrome-app-bar-active',
  '--color-theme-chrome-app-bar-separator',
  HEADER_ACCENT_KEY,
] as const;

const HEADER_EXPORT_CHROME_VAR_KEYS = HEADER_CHROME_VAR_KEYS.filter(
  key => key !== HEADER_ACCENT_KEY
);

const SETTINGS_CHROME_VAR_KEYS = [
  '--color-theme-chrome-settings-rail-bg',
  '--color-theme-chrome-settings-nav-item-active-bg',
] as const;

type ChromeOverrideVarKey = (typeof CHROME_OVERRIDE_VAR_KEYS)[number];

const CHROME_VAR_HINTS: Record<ChromeOverrideVarKey, string> = {
  [HEADER_BAR_KEY]: 'Header bar',
  '--color-theme-chrome-app-bar-fg': 'Header title, language, library and settings',
  '--color-theme-chrome-app-bar-fg-hover': 'Header link text on hover and when current',
  '--color-theme-chrome-app-bar-hover': 'Resting fill of language, library and settings',
  '--color-theme-chrome-app-bar-active': 'Current link and header button hover',
  '--color-theme-chrome-app-bar-separator': 'Line under the header',
  [HEADER_ACCENT_KEY]: 'Current page in the header menu: its text and underline',
  '--color-theme-chrome-settings-rail-bg': 'Settings sidebar',
  '--color-theme-chrome-settings-nav-item-active-bg': 'Active settings navigation item',
};
const CHROME_VAR_LABELS: Record<ChromeOverrideVarKey, string> = {
  [HEADER_BAR_KEY]: 'Header bar background',
  '--color-theme-chrome-app-bar-fg': 'Header bar text',
  '--color-theme-chrome-app-bar-fg-hover': 'Header bar hover text',
  '--color-theme-chrome-app-bar-hover': 'Header bar hover background',
  '--color-theme-chrome-app-bar-active': 'Header bar active background',
  '--color-theme-chrome-app-bar-separator': 'Header bar divider',
  [HEADER_ACCENT_KEY]: 'Header bar active link',
  '--color-theme-chrome-settings-rail-bg': 'Settings sidebar background',
  '--color-theme-chrome-settings-nav-item-active-bg': 'Settings navigation active background',
};

const LIGHT_REST_TOWARD_BLACK = (0xff - 0xfa) / 0xff;
const LIGHT_MID_TOWARD_BLACK = (0xff - 0xf0) / 0xff;
const LIGHT_OPEN_TOWARD_BLACK = (0xff - 0xee) / 0xff;
const DARK_REST_TOWARD_WHITE = (0x2a - 0x24) / (0xff - 0x24);
const DARK_MID_TOWARD_BLACK = (0x24 - 0x1a) / 0x24;
const DARK_OPEN_TOWARD_WHITE = (0x33 - 0x24) / (0xff - 0x24);
const HEADER_SECONDARY_TOWARD_BAR = (0x33 - 0x1a) / (0xff - 0x1a);
const DESIGN_DARK_INK = '#F5F0E8';
const DESIGN_DARK_SECONDARY = '#D4CDB8';
const DESIGN_LIGHT_INK = '#1A1A1A';
const DESIGN_LIGHT_SECONDARY = '#333333';
const DARK_CHIP_INK_BIAS = 0.85;

const usesDarkChipRelation = (bar: string) =>
  checkContrast(bar, '#FFFFFF').ratio >=
  checkContrast(bar, DESIGN_LIGHT_INK).ratio * DARK_CHIP_INK_BIAS;

const headerChipFillsFromBar = (bar: string) => {
  if (!usesDarkChipRelation(bar)) {
    return {
      rest: mixHex(bar, '#000000', LIGHT_REST_TOWARD_BLACK),
      mid: mixHex(bar, '#000000', LIGHT_MID_TOWARD_BLACK),
      open: mixHex(bar, '#000000', LIGHT_OPEN_TOWARD_BLACK),
    };
  }
  return {
    rest: mixHex(bar, '#FFFFFF', DARK_REST_TOWARD_WHITE),
    mid: mixHex(bar, '#000000', DARK_MID_TOWARD_BLACK),
    open: mixHex(bar, '#FFFFFF', DARK_OPEN_TOWARD_WHITE),
  };
};

const passesOn = (grounds: string[], ink: string) =>
  grounds.every(background => checkContrast(background, ink).passesAA);

const headerInk = (grounds: string[]) => {
  const preferred = [DESIGN_DARK_INK, DESIGN_LIGHT_INK, '#FFFFFF'];
  const passing = preferred.find(ink => passesOn(grounds, ink));
  if (passing) return passing;
  const worst = (ink: string) =>
    Math.min(...grounds.map(background => checkContrast(background, ink).ratio));
  return preferred.reduce((best, ink) => (worst(ink) > worst(best) ? ink : best));
};

const isDarkInk = (fg: string) =>
  sameHex(fg, DESIGN_LIGHT_INK) || sameHex(fg, DESIGN_LIGHT_SECONDARY);

const crossesMidLuminance = (fillL: number, nextL: number, midL: number) =>
  (fillL >= midL && nextL < midL) || (fillL <= midL && nextL > midL);

const readableFill = (fill: string, fg: string, mid?: string) => {
  if (passesOn([fill], fg)) return fill;
  const target = isDarkInk(fg) ? '#FFFFFF' : '#000000';
  const midL = mid === undefined ? undefined : getRelativeLuminanceFromHex(mid);
  const fillL = getRelativeLuminanceFromHex(fill);
  for (let step = 1; step <= 20; step += 1) {
    const next = mixHex(fill, target, step / 20);
    if (midL !== undefined && crossesMidLuminance(fillL, getRelativeLuminanceFromHex(next), midL)) {
      break;
    }
    if (passesOn([next], fg)) return next;
  }
  return passesOn([target], fg) ? target : fill;
};

const restFillForInk = (rest: string, bar: string, fg: string) => {
  if (passesOn([rest], fg)) return rest;
  const adjusted = readableFill(rest, fg);
  if (passesOn([adjusted], fg)) return adjusted;
  return passesOn([bar], fg) ? bar : adjusted;
};

const designedSecondary = (emphasis: string) => {
  if (sameHex(emphasis, DESIGN_DARK_INK)) return DESIGN_DARK_SECONDARY;
  if (sameHex(emphasis, DESIGN_LIGHT_INK)) return DESIGN_LIGHT_SECONDARY;
  return undefined;
};

const headerRestInk = (bar: string, emphasis: string) => {
  const designed = designedSecondary(emphasis);
  if (designed && passesOn([bar], designed)) return designed;
  const stepped = mixHex(emphasis, bar, HEADER_SECONDARY_TOWARD_BAR);
  if (passesOn([bar], stepped)) return stepped;
  return emphasis;
};

const headerCompanionsFromBar = (bar: string) => {
  const fills = headerChipFillsFromBar(bar);
  const emphasis = headerInk([bar, fills.rest, fills.mid, fills.open]);
  const fg = headerRestInk(bar, emphasis);
  const rest = restFillForInk(fills.rest, bar, fg);
  const midFill = readableFill(fills.mid, emphasis);
  return {
    '--color-theme-chrome-app-bar-fg': fg,
    '--color-theme-chrome-app-bar-fg-hover': emphasis,
    '--color-theme-chrome-app-bar-hover': rest,
    '--header-chip-hover': midFill,
    '--color-theme-chrome-app-bar-active': readableFill(fills.open, emphasis, midFill),
    '--color-theme-chrome-app-bar-separator': mixHex(bar, emphasis, 0.28),
  };
};

const fillChromeImportDefaults = (
  partial: Partial<Record<ChromeOverrideVarKey, string>>
): Partial<Record<ChromeOverrideVarKey, string>> => {
  const bar = partial[HEADER_BAR_KEY];
  if (!bar) return partial;
  const derived = headerCompanionsFromBar(bar);
  const filled: Partial<Record<ChromeOverrideVarKey, string>> = { ...partial };
  HEADER_CHROME_VAR_KEYS.forEach(key => {
    if (key === HEADER_BAR_KEY || key === HEADER_ACCENT_KEY) return;
    filled[key] = partial[key] ?? derived[key];
  });
  return filled;
};

export {
  CHROME_OVERRIDE_VAR_KEYS,
  HEADER_CHROME_VAR_KEYS,
  HEADER_EXPORT_CHROME_VAR_KEYS,
  HEADER_BAR_KEY,
  HEADER_ACCENT_KEY,
  HEADER_ACCENT_FILE_KEY,
  SETTINGS_CHROME_VAR_KEYS,
  CHROME_VAR_LABELS,
  CHROME_VAR_HINTS,
  fillChromeImportDefaults,
  headerCompanionsFromBar,
};
export type { ChromeOverrideVarKey };
