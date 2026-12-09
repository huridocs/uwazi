import { fitMenuLinks } from '../menuFit.js';

const rect = (left: number, right: number): DOMRect =>
  ({
    left,
    right,
    width: right - left,
    top: 0,
    bottom: 40,
    height: 40,
    x: left,
    y: 0,
    toJSON: () => ({}),
  }) as DOMRect;

describe('fitMenuLinks', () => {
  it('folds to available width without padding for start align', () => {
    const fit = fitMenuLinks({
      widths: [40, 40, 40, 40],
      moreWidth: 48,
      gap: 8,
      available: 100,
      align: 'start',
    });
    expect(fit).toEqual({ count: 1, padLeft: 0, padRight: 0 });
  });

  it('pads when the centred fold still shows at least half the links', () => {
    const fit = fitMenuLinks({
      widths: [20, 20, 20, 20],
      moreWidth: 40,
      gap: 8,
      available: 200,
      align: 'center',
      bar: rect(0, 400),
      wrap: rect(20, 300),
    });
    expect(fit.count).toBe(4);
    expect(fit.padLeft).toBe(80);
    expect(fit.padRight).toBe(0);
  });

  it('drops centre padding when folding for lean would hide most links', () => {
    const fit = fitMenuLinks({
      widths: [50, 50, 50, 50, 50, 50],
      moreWidth: 40,
      gap: 8,
      available: 200,
      align: 'center',
      bar: rect(0, 400),
      wrap: rect(20, 300),
    });
    expect(fit.padLeft).toBe(0);
    expect(fit.padRight).toBe(0);
    expect(fit.count).toBeGreaterThan(0);
  });
});
