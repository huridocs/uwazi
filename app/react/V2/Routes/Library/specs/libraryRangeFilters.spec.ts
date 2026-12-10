import {
  clearNumericRangeBound,
  hasOpenEndedNumericRangeSlots,
  isNumericRangeSlots,
  loneMillisecondRange,
  toRangeFilterValue,
  toSecondsBound,
} from '../libraryRangeFilters.js';
import { toSearchEndpointQuery } from '#V2/services/search/librarySearchEndpoint.js';

describe('libraryRangeFilters', () => {
  it('detects open-ended numeric range slots', () => {
    expect(hasOpenEndedNumericRangeSlots(['1796083200', ''])).toBe(true);
    expect(hasOpenEndedNumericRangeSlots(['', '1796083200'])).toBe(true);
    expect(hasOpenEndedNumericRangeSlots(['1796083200', '1798675200'])).toBe(false);
    expect(hasOpenEndedNumericRangeSlots(['1796083200'])).toBe(false);
  });

  it('clears one numeric range bound without collapsing to a lone scalar', () => {
    expect(isNumericRangeSlots(['1796083200', '1798675200'])).toBe(true);
    expect(clearNumericRangeBound(['1796083200', '1798675200'], '1796083200')).toEqual([
      '',
      '1798675200',
    ]);
    expect(clearNumericRangeBound(['1796083200', ''], '1796083200')).toEqual([]);
  });

  it('maps range bounds to seconds, including historical millisecond values', () => {
    expect(toRangeFilterValue('1796083200000', '')).toEqual({ from: 1796083200, to: null });
    expect(toRangeFilterValue('', '1796083200')).toEqual({ from: null, to: 1796083200 });
    expect(toRangeFilterValue('1704067200', '1735689600')).toEqual({
      from: 1704067200,
      to: 1735689600,
    });
    expect(toSecondsBound(String(Date.UTC(1960, 5, 15)))).toBe(
      Math.floor(Date.UTC(1960, 5, 15) / 1000)
    );
  });

  it('treats a lone millisecond timestamp as an open-ended from bound', () => {
    expect(loneMillisecondRange('1796083200000')).toEqual({ from: 1796083200, to: null });
    expect(loneMillisecondRange('1796083200')).toBeUndefined();
  });

  it('wires open-ended and legacy compact URL ranges into /api/search filters', () => {
    expect(
      toSearchEndpointQuery({
        filters: { daterange: ['1796083200000', ''] },
      }).filters
    ).toEqual({ daterange: { from: 1796083200, to: null } });
    expect(
      toSearchEndpointQuery({
        filters: { daterange: ['1796083200000'] },
      }).filters
    ).toEqual({ daterange: { from: 1796083200, to: null } });
    expect(
      toSearchEndpointQuery({
        filters: { amount: ['1796083200'] },
      }).filters
    ).toEqual({ amount: '1796083200' });
  });
});
