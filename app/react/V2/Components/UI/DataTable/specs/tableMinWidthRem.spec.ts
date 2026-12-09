import { resizedTableMinWidth, tableMinWidthRem } from '../tableMinWidthRem.js';

describe('tableMinWidthRem', () => {
  it('sums fixed rem tracks plus gaps and padding', () => {
    expect(
      tableMinWidthRem([
        { id: 'a', header: 'A', cell: () => null, width: '10rem' },
        { id: 'b', header: 'B', cell: () => null, width: '6rem' },
      ])
    ).toBe(10 + 6 + 0.75 + 2);
  });

  it('uses the minmax minimum so flexible tracks still scroll when needed', () => {
    expect(
      tableMinWidthRem([
        { id: 'title', header: 'Title', cell: () => null, width: 'minmax(16rem, 3fr)' },
        { id: 'country', header: 'Country', cell: () => null, width: 'minmax(8rem, 1fr)' },
      ])
    ).toBe(16 + 8 + 0.75 + 2);
  });
});

describe('resizedTableMinWidth', () => {
  const columns = [
    { id: 'title', header: 'Title', cell: () => null, width: 'minmax(16rem, 3fr)' },
    { id: 'country', header: 'Country', cell: () => null, width: 'minmax(8rem, 1fr)' },
  ];

  it('matches the rem minimum while nothing is resized', () => {
    expect(resizedTableMinWidth(columns, {})).toBe(`calc(${16 + 8 + 0.75 + 2}rem + 0px)`);
  });

  it('swaps a resized column minimum for its px width', () => {
    expect(resizedTableMinWidth(columns, { title: 120 })).toBe(`calc(${8 + 0.75 + 2}rem + 120px)`);
  });
});
