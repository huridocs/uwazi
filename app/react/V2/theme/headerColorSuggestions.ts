import { checkContrast, getContrastTextColor } from '#shared/utils/contrast.js';
import { colorPaletteFromHex } from './colorPaletteFromHex.js';
import {
  HEADER_ACCENT_KEY,
  HEADER_BAR_KEY,
  HEADER_CHROME_VAR_KEYS,
  headerCompanionsFromBar,
  type ChromeOverrideVarKey,
} from './themeChromeOverrides.js';
import { isValidHex, sameHex } from './themePaletteSort.js';
import { themeStorageKey } from './themeStorageKey.js';
import type { ThemeMode } from './tokens.js';

const inkFor = getContrastTextColor;

const contrastRatio = (swatch: string, against: string, swatchIsBackground: boolean) =>
  checkContrast(swatchIsBackground ? swatch : against, swatchIsBackground ? against : swatch).ratio;

const colorsByContrast = (colors: string[], against: string, swatchIsBackground: boolean) =>
  [...new Set(colors.filter(isValidHex))].sort(
    (left, right) =>
      contrastRatio(right, against, swatchIsBackground) -
      contrastRatio(left, against, swatchIsBackground)
  );

type HeaderCompanions = ReturnType<typeof headerCompanionsFromBar>;

const suggestionPalette = (
  displayValue: string,
  colorOptions: string[],
  companions: HeaderCompanions
) => [
  ...Object.values(companions),
  ...colorPaletteFromHex(displayValue),
  ...colorOptions,
  '#1A1A1A',
  '#FFFFFF',
];

const companionSuggestion = (
  key: ChromeOverrideVarKey,
  companions: HeaderCompanions,
  text: string
) => {
  if (key === HEADER_ACCENT_KEY) return text;
  if (key === HEADER_BAR_KEY) return undefined;
  if (key in companions) return companions[key as keyof HeaderCompanions];
  return undefined;
};

const pickerInk = (key: ChromeOverrideVarKey, companions: HeaderCompanions, text: string) => {
  if (key === '--color-theme-chrome-app-bar-hover') {
    return companions['--color-theme-chrome-app-bar-fg'];
  }
  if (key === '--color-theme-chrome-app-bar-active') {
    return companions['--color-theme-chrome-app-bar-fg-hover'];
  }
  return text;
};

const swatchOnBar = (key: ChromeOverrideVarKey) =>
  key === '--color-theme-chrome-app-bar-fg' ||
  key === '--color-theme-chrome-app-bar-fg-hover' ||
  key === '--color-theme-chrome-app-bar-separator';

const swatchOnRest = (key: ChromeOverrideVarKey) => key === HEADER_ACCENT_KEY;

const passingSwatches = ({
  palette,
  ground,
  ink,
  swatchIsForeground,
}: {
  palette: string[];
  ground: string;
  ink: string;
  swatchIsForeground: boolean;
}) => {
  const ordered = colorsByContrast(palette, swatchIsForeground ? ground : ink, !swatchIsForeground);
  const passes = (swatch: string) =>
    checkContrast(swatchIsForeground ? ground : swatch, swatchIsForeground ? swatch : ink).passesAA;
  const compatible = ordered.filter(passes);
  return { passes, shown: compatible.length ? compatible : ordered.slice(0, 1) };
};

const headerPickerColors = ({
  key,
  displayValue,
  colorOptions,
  bar,
  text,
}: {
  key: ChromeOverrideVarKey;
  displayValue: string;
  colorOptions: string[];
  bar: string;
  text: string;
}) => {
  const companions = headerCompanionsFromBar(bar);
  const ink = pickerInk(key, companions, text);
  const onBar = swatchOnBar(key);
  const onRest = swatchOnRest(key);
  const ground = onRest ? companions['--color-theme-chrome-app-bar-hover'] : bar;
  const { passes, shown } = passingSwatches({
    palette: suggestionPalette(displayValue, colorOptions, companions),
    ground,
    ink,
    swatchIsForeground: onBar || onRest,
  });
  const proposed = companionSuggestion(key, companions, text);
  const suggestion = proposed && passes(proposed) ? proposed : shown[0];
  if (!suggestion) return shown;
  return [suggestion, ...shown.filter(swatch => !sameHex(swatch, suggestion))];
};

const headerColorsFromBar = (
  themeVars: Record<string, string | undefined>,
  mode: ThemeMode,
  hex: string | undefined
) => {
  const next: Record<string, string | undefined> = { ...themeVars };
  const proposed: Record<string, string | undefined> = hex ? headerCompanionsFromBar(hex) : {};
  HEADER_CHROME_VAR_KEYS.forEach(key => {
    const storedKey = themeStorageKey(mode, key);
    if (key === HEADER_BAR_KEY) {
      if (hex) next[storedKey] = hex;
      else delete next[storedKey];
      return;
    }
    if (key === HEADER_ACCENT_KEY) {
      if (hex) next[storedKey] = proposed['--color-theme-chrome-app-bar-fg'];
      else delete next[storedKey];
      return;
    }
    const value = proposed[key];
    if (value) next[storedKey] = value;
    else delete next[storedKey];
  });
  return next;
};

export { colorsByContrast, headerColorsFromBar, headerPickerColors, inkFor };
