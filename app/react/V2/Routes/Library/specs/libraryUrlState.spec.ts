import {
  DEFAULT_LIBRARY_URL_STATE,
  parseCompactFilters,
  serializeCompactFilters,
  parseAndFilters,
  serializeAndFilters,
  parseLibrarySearchParams,
  serializeLibrarySearchParams,
  serializeLibrarySearchString,
  normalizeFilters,
  publishedStatusFromFilters,
} from '../libraryUrlState.js';

describe('libraryUrlState', () => {
  describe('compact filters', () => {
    it('round-trips the canonical example', () => {
      const raw = '(country:(ES,FR),type:(daw3raf34fasdf,asdfaf34faafsd),year:(2020,2021))';
      const parsed = parseCompactFilters(raw);
      expect(parsed).toEqual({
        country: ['ES', 'FR'],
        type: ['daw3raf34fasdf', 'asdfaf34faafsd'],
        year: ['2020', '2021'],
      });
      expect(serializeCompactFilters(parsed!)).toBe(raw);
    });

    it('parses empty and quoted values', () => {
      expect(parseCompactFilters('')).toEqual({});
      expect(parseCompactFilters('()')).toEqual({});
      expect(parseCompactFilters("(title:('hello world'))")).toEqual({
        title: ['hello world'],
      });
      expect(serializeCompactFilters({ title: ['hello world'] })).toBe("(title:('hello world'))");
    });

    it('returns null for invalid input', () => {
      expect(parseCompactFilters('country:ES')).toBeNull();
      expect(parseCompactFilters('(country:ES)')).toBeNull();
    });

    it('round-trips property names that keep accents and other characters from the label', () => {
      expect(parseCompactFilters('(país:(ES),año:(2020))')).toEqual({
        país: ['ES'],
        año: ['2020'],
      });
      expect(serializeCompactFilters({ país: ['ES'], año: ['2020'] })).toBe(
        '(país:(ES),año:(2020))'
      );
      expect(parseCompactFilters("('my_foreïgn$próp':(a))")).toEqual({
        my_foreïgn$próp: ['a'],
      });
      expect(serializeCompactFilters({ my_foreïgn$próp: ['a'] })).toBe("('my_foreïgn$próp':(a))");
      expect(parseAndFilters('(país,año)')).toEqual(['país', 'año']);
      expect(parseAndFilters("('my_foreïgn$próp',país)")).toEqual(['my_foreïgn$próp', 'país']);
      expect(serializeAndFilters(['país', 'my_foreïgn$próp'])).toBe("(país,'my_foreïgn$próp')");
    });

    it('drops status when both published and restricted are selected', () => {
      expect(normalizeFilters({ status: ['published', 'restricted'], type: ['a'] })).toEqual({
        type: ['a'],
      });
    });

    it('drops empty and whitespace-only filter values', () => {
      expect(normalizeFilters({ method: [''], title: ['  '], country: ['ES', ''] })).toEqual({
        country: ['ES'],
      });
    });

    it('keeps open-ended numeric range slots so from/to stay distinct', () => {
      expect(normalizeFilters({ daterange: ['1796083200', ''] })).toEqual({
        daterange: ['1796083200', ''],
      });
      expect(normalizeFilters({ date: ['', '1796083200'] })).toEqual({
        date: ['', '1796083200'],
      });
      expect(serializeCompactFilters(normalizeFilters({ daterange: ['1796083200', ''] }))).toBe(
        "(daterange:(1796083200,''))"
      );
      expect(parseCompactFilters("(daterange:(1796083200,''))")).toEqual({
        daterange: ['1796083200', ''],
      });
    });

    it('maps omitted status to all, and single values to published or restricted', () => {
      expect(publishedStatusFromFilters(undefined)).toBe('all');
      expect(publishedStatusFromFilters(['published', 'restricted'])).toBe('all');
      expect(publishedStatusFromFilters(['published'])).toBe('published');
      expect(publishedStatusFromFilters(['restricted'])).toBe('restricted');
    });
  });

  describe('search params', () => {
    it('defaults to 50 results per page and omits that default from the URL', () => {
      expect(DEFAULT_LIBRARY_URL_STATE.limit).toBe(50);
      expect(parseLibrarySearchParams(new URLSearchParams()).limit).toBe(50);
      const state = {
        filters: { type: ['abc'] },
        andFilters: [],
        permissionFilters: [],
        permissionsAnd: false,
        search: 'batman',
        limit: 50,
        page: 1,
        sort: 'creationDate',
        order: 'desc' as const,
        view: 'cards' as const,
      };
      expect(serializeLibrarySearchString(state)).toBe(
        'filters=(type:(abc))&search=batman&sort=creationDate&order=desc'
      );
      expect(parseLibrarySearchParams(serializeLibrarySearchParams(state))).toEqual(state);
    });

    describe('sort and order', () => {
      it('encodes default sort and order in the URL like V1', () => {
        expect(DEFAULT_LIBRARY_URL_STATE.sort).toBe('creationDate');
        expect(DEFAULT_LIBRARY_URL_STATE.order).toBe('desc');
        expect(serializeLibrarySearchString(DEFAULT_LIBRARY_URL_STATE)).toBe(
          'sort=creationDate&order=desc'
        );
        expect(parseLibrarySearchParams(new URLSearchParams())).toMatchObject({
          sort: 'creationDate',
          order: 'desc',
        });
      });

      it('loads compact URLs without sort as creationDate desc', () => {
        expect(parseLibrarySearchParams(new URLSearchParams('search=batman'))).toMatchObject({
          search: 'batman',
          sort: 'creationDate',
          order: 'desc',
        });
      });
    });

    it('keeps non-default pagination and sort', () => {
      const params = serializeLibrarySearchParams({
        filters: {},
        search: '',
        limit: 10,
        page: 4,
        sort: 'title',
        order: 'asc',
        view: 'table',
      });
      expect(params.get('limit')).toBe('10');
      expect(params.get('page')).toBe('4');
      expect(params.get('from')).toBeNull();
      expect(params.get('sort')).toBe('title');
      expect(params.get('order')).toBe('asc');
      expect(params.get('view')).toBe('table');
    });

    it('round-trips permission picks and one shared AND', () => {
      const state = {
        ...DEFAULT_LIBRARY_URL_STATE,
        permissionFilters: [
          { level: 'read' as const, refId: 'user1' },
          { level: 'write' as const, refId: 'group1' },
        ],
        permissionsAnd: true,
      };
      expect(serializeLibrarySearchString(state)).toBe(
        'permissionFilters=(read:(user1),write:(group1))&permissionsAnd=1&sort=creationDate&order=desc'
      );
      expect(parseLibrarySearchParams(serializeLibrarySearchParams(state))).toEqual(state);
    });

    it('round-trips AND properties as andFilters=(name)', () => {
      const state = {
        ...DEFAULT_LIBRARY_URL_STATE,
        filters: { descriptores: ['d1', 'd2'] },
        andFilters: ['descriptores'],
      };
      expect(serializeLibrarySearchString(state)).toBe(
        'filters=(descriptores:(d1,d2))&andFilters=(descriptores)&sort=creationDate&order=desc'
      );
      expect(parseLibrarySearchParams(serializeLibrarySearchParams(state))).toEqual(state);
    });

    it('parses and serializes andFilters lists', () => {
      expect(parseAndFilters('')).toEqual([]);
      expect(parseAndFilters('()')).toEqual([]);
      expect(parseAndFilters('(descriptores,related)')).toEqual(['descriptores', 'related']);
      expect(parseAndFilters('descriptores')).toBeNull();
      expect(serializeAndFilters(['descriptores', 'related'])).toBe('(descriptores,related)');
      expect(serializeAndFilters([])).toBe('');
    });

    describe('from offset', () => {
      it('reads a leftover from offset as a page and does not write it back', () => {
        const parsed = parseLibrarySearchParams(new URLSearchParams('from=100&limit=50'));
        expect(parsed.page).toBe(3);
        expect(parsed.limit).toBe(50);
        expect(serializeLibrarySearchString(parsed)).toBe('page=3&sort=creationDate&order=desc');
      });

      it('keeps a non-default page size when rewriting a leftover from offset', () => {
        const parsed = parseLibrarySearchParams(new URLSearchParams('from=60&limit=30'));
        expect(parsed.page).toBe(3);
        expect(parsed.limit).toBe(30);
        expect(serializeLibrarySearchString(parsed)).toBe(
          'limit=30&page=3&sort=creationDate&order=desc'
        );
      });
    });

    it('keeps existing view params and falls back to cards when none is set', () => {
      expect(parseLibrarySearchParams(new URLSearchParams()).view).toBe('cards');
      expect(parseLibrarySearchParams(new URLSearchParams('view=table')).view).toBe('table');
      expect(parseLibrarySearchParams(new URLSearchParams('view=map')).view).toBe('map');
    });

    it('keeps map and table view params and falls back unknown views to cards', () => {
      const params = serializeLibrarySearchParams({
        ...DEFAULT_LIBRARY_URL_STATE,
        view: 'map',
      });
      expect(params.get('view')).toBe('map');
      expect(parseLibrarySearchParams(new URLSearchParams('view=table')).view).toBe('table');
      expect(parseLibrarySearchParams(new URLSearchParams('view=list')).view).toBe('cards');
      expect(parseLibrarySearchParams(new URLSearchParams('view=timeline')).view).toBe('cards');
      expect(parseLibrarySearchParams(new URLSearchParams('view=bogus')).view).toBe('cards');
    });

    describe('saved view', () => {
      it('opens the saved map when the URL has no view and keeps an explicit table', () => {
        expect(parseLibrarySearchParams(new URLSearchParams(), 'map').view).toBe('map');
        expect(parseLibrarySearchParams(new URLSearchParams('view=table'), 'map').view).toBe(
          'table'
        );
        expect(parseLibrarySearchParams(new URLSearchParams('view=bogus'), 'map').view).toBe('map');
      });

      it('omits the saved map from the URL and keeps an explicit cards view', () => {
        expect(
          serializeLibrarySearchString({ ...DEFAULT_LIBRARY_URL_STATE, view: 'map' }, 'map')
        ).toBe('sort=creationDate&order=desc');
        expect(
          serializeLibrarySearchString({ ...DEFAULT_LIBRARY_URL_STATE, view: 'cards' }, 'map')
        ).toBe('sort=creationDate&order=desc&view=cards');
      });
    });
  });
});
