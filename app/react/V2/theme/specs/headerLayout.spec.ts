import {
  headerHeightFrom,
  headerHeightOf,
  headerHeightRem,
  headerLayoutFrom,
  headerLayoutOf,
  menuAlignOf,
  withHeaderHeight,
  withHeaderLayout,
  HEADER_HEIGHT_KEY,
  HEADER_LAYOUT_KEY,
} from '../headerLayout.js';

describe('headerLayout', () => {
  it('reads known layouts and rejects unknown ids', () => {
    expect(headerLayoutFrom('menu-centred')).toBe('menu-centred');
    expect(headerLayoutFrom('centred')).toBe('standard');
    expect(headerLayoutFrom('two-rows')).toBe('standard');
    expect(headerLayoutFrom(undefined)).toBe('standard');
    expect(headerLayoutOf({})).toBe('standard');
    expect(headerLayoutOf({ [HEADER_LAYOUT_KEY]: 'compact' })).toBe('compact');
  });

  it('maps layouts to menu alignment', () => {
    expect(menuAlignOf('standard')).toBe('start');
    expect(menuAlignOf('compact')).toBe('start');
    expect(menuAlignOf('menu-centred')).toBe('center');
    expect(menuAlignOf('menu-end')).toBe('end');
  });

  it('stores non-standard layouts and clears Standard', () => {
    expect(withHeaderLayout({ a: '1' }, 'menu-end')).toEqual({
      a: '1',
      [HEADER_LAYOUT_KEY]: 'menu-end',
    });
    expect(withHeaderLayout({ [HEADER_LAYOUT_KEY]: 'compact', a: '1' }, 'standard')).toEqual({
      a: '1',
    });
  });

  it('reads heights and clears Default', () => {
    expect(headerHeightFrom('tall')).toBe('tall');
    expect(headerHeightFrom('unknown')).toBe('default');
    expect(headerHeightOf({ [HEADER_HEIGHT_KEY]: 'extra-tall' })).toBe('extra-tall');
    expect(withHeaderHeight({}, 'tall')).toEqual({ [HEADER_HEIGHT_KEY]: 'tall' });
    expect(withHeaderHeight({ [HEADER_HEIGHT_KEY]: 'tall' }, 'default')).toEqual({});
  });

  it('keeps Compact at 2.5rem and ignores the height step', () => {
    expect(headerHeightRem('compact', 'extra-tall')).toBe(2.5);
    expect(headerHeightRem('standard', 'tall')).toBe(4.5);
    expect(headerHeightRem('menu-centred', 'default')).toBe(3.25);
  });
});
