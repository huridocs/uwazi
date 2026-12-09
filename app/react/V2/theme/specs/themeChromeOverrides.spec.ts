import { checkContrast } from '#shared/utils/contrast.js';
import { headerCompanionsFromBar } from '../themeChromeOverrides.js';

describe('headerCompanionsFromBar chip fills', () => {
  it('keeps a subtle light-bar step like white → warm / parchment / vellum', () => {
    const chips = headerCompanionsFromBar('#FFFFFF');
    expect(chips['--color-theme-chrome-app-bar-hover']).toBe('#fafafa');
    expect(chips['--header-chip-hover']).toBe('#f0f0f0');
    expect(chips['--color-theme-chrome-app-bar-active']).toBe('#eeeeee');
  });

  it('tints a salmon bar only slightly instead of muddy dark red', () => {
    const chips = headerCompanionsFromBar('#FF7A7A');
    expect(chips['--color-theme-chrome-app-bar-hover']).toBe('#fa7878');
    expect(chips['--header-chip-hover']).toBe('#f07373');
    expect(chips['--color-theme-chrome-app-bar-active']).toBe('#ee7272');
    const ink = chips['--color-theme-chrome-app-bar-fg-hover'];
    expect(checkContrast(chips['--color-theme-chrome-app-bar-hover'], ink).passesAA).toBe(true);
    expect(checkContrast(chips['--header-chip-hover'], ink).passesAA).toBe(true);
    expect(checkContrast(chips['--color-theme-chrome-app-bar-active'], ink).passesAA).toBe(true);
  });

  it('uses the dark design rest / mid / open steps from the prototype surface', () => {
    const chips = headerCompanionsFromBar('#242424');
    expect(chips['--color-theme-chrome-app-bar-hover']).toBe('#2a2a2a');
    expect(chips['--header-chip-hover']).toBe('#1a1a1a');
    expect(chips['--color-theme-chrome-app-bar-active']).toBe('#333333');
  });

  it('applies the dark relation to a dark slate bar', () => {
    const chips = headerCompanionsFromBar('#1F2937');
    expect(chips['--color-theme-chrome-app-bar-hover']).toBe('#252f3c');
    expect(chips['--header-chip-hover']).toBe('#161e28');
    expect(chips['--color-theme-chrome-app-bar-active']).toBe('#2e3845');
  });

  it('uses the dark chip relation for mid-gray bars that prefer light ink', () => {
    const chips = headerCompanionsFromBar('#808080');
    expect(chips['--header-chip-hover']).toBe('#5c5c5c');
    expect(chips['--color-theme-chrome-app-bar-hover']).toBe('#767676');
    expect(chips['--color-theme-chrome-app-bar-active']).toBe('#747474');
    expect(chips['--color-theme-chrome-app-bar-hover']).not.toBe(chips['--header-chip-hover']);
    expect(chips['--color-theme-chrome-app-bar-active']).not.toBe(chips['--header-chip-hover']);
    const fg = chips['--color-theme-chrome-app-bar-fg'];
    expect(checkContrast(chips['--color-theme-chrome-app-bar-hover'], fg).passesAA).toBe(true);
  });
});
