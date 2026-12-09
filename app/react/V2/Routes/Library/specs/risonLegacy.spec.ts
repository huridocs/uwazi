import { encodeSearch } from '#app/Library/actions/libraryActions.js';
import {
  isLegacyRisonQuery,
  legacyLibraryRedirectUrl,
  legacyRisonToLibraryUrlState,
  translateLegacySearchParams,
} from '../risonLegacy.js';
import { serializeLibrarySearchString } from '../libraryUrlState.js';

describe('risonLegacy', () => {
  it('detects a V1 q= rison blob', () => {
    expect(isLegacyRisonQuery(new URLSearchParams('q=(from:0,limit:30)'))).toBe(true);
    expect(isLegacyRisonQuery(new URLSearchParams('search=batman'))).toBe(false);
    expect(isLegacyRisonQuery(new URLSearchParams('q=batman'))).toBe(false);
  });

  it('translates encodeSearch output into compact URL state', () => {
    const q = encodeSearch(
      {
        searchTerm: 'batman',
        types: ['daw3raf34fasdf', 'asdfaf34faafsd'],
        filters: {
          country: { values: ['ES', 'FR'] },
          year: { from: 2020, to: 2021 },
        },
        from: 0,
        limit: 10,
        sort: 'title',
        order: 'asc',
      },
      false
    );

    expect(legacyRisonToLibraryUrlState(q)).toEqual({
      filters: {
        type: ['daw3raf34fasdf', 'asdfaf34faafsd'],
        country: ['ES', 'FR'],
        year: ['2020', '2021'],
      },
      andFilters: [],
      permissionFilters: [],
      permissionsAnd: false,
      search: 'batman',
      limit: 10,
      page: 1,
      sort: 'title',
      order: 'asc',
      view: 'cards',
    });
  });

  it('keeps open-ended V1 date ranges as from/to slots', () => {
    expect(
      legacyRisonToLibraryUrlState('(filters:(daterange:(from:1796083200,to:!n)),limit:30)')
        .filters.daterange
    ).toEqual(['1796083200', '']);
    expect(
      legacyRisonToLibraryUrlState('(filters:(date:(from:!n,to:1796083200)),limit:30)').filters.date
    ).toEqual(['', '1796083200']);
  });

  it('turns a V1 from offset into a page', () => {
    expect(legacyRisonToLibraryUrlState('(from:60,limit:30)').page).toBe(3);
    expect(serializeLibrarySearchString(legacyRisonToLibraryUrlState('(from:60,limit:30)'))).toBe(
      'limit=30&page=3&sort=creationDate&order=desc'
    );
  });

  it('maps includeUnpublished:!t to omitted status (all)', () => {
    const state = legacyRisonToLibraryUrlState('(includeUnpublished:!t,limit:30)');
    expect(state.filters.status).toBeUndefined();
    expect(state.limit).toBe(30);
  });

  it('maps unpublished-only to status:(restricted) and the default page size', () => {
    const state = legacyRisonToLibraryUrlState('(unpublished:!t,includeUnpublished:!f)');
    expect(state.filters.status).toEqual(['restricted']);
    expect(state.limit).toBe(50);
  });

  it('rewrites URLSearchParams and drops q', () => {
    const next = translateLegacySearchParams(
      new URLSearchParams("q=(searchTerm:'batman',types:!('abc'),limit:10)")
    );
    expect(next.get('q')).toBeNull();
    expect(next.get('search')).toBe('batman');
    expect(next.get('filters')).toBe('(type:(abc))');
    expect(next.get('limit')).toBe('10');
  });

  it('keeps V1 and:true as andFilters', () => {
    const q = encodeSearch(
      {
        filters: {
          multiselect1: { values: ['EgyptID', 'SpainID'], and: true },
        },
      },
      false
    );
    const state = legacyRisonToLibraryUrlState(q);
    expect(state.filters.multiselect1).toEqual(['EgyptID', 'SpainID']);
    expect(state.andFilters).toEqual(['multiselect1']);
    expect(serializeLibrarySearchString(state)).toContain('andFilters=(multiselect1)');
  });

  it('translates a V1 bookmark with encoded quotes, _score and treatAs', () => {
    const params = new URLSearchParams(
      'q=(allAggregations:!f,from:0,includeUnpublished:!f,limit:30,order:desc,searchTerm:%27arroz%27,sort:_score,treatAs:number,unpublished:!f)'
    );
    expect(isLegacyRisonQuery(params)).toBe(true);
    expect(legacyRisonToLibraryUrlState(params.get('q') ?? '')).toEqual({
      filters: { status: ['published'] },
      andFilters: [],
      permissionFilters: [],
      permissionsAnd: false,
      search: 'arroz',
      limit: 30,
      page: 1,
      sort: '_score',
      order: 'desc',
      view: 'cards',
    });
  });

  describe('edge cases', () => {
    it('keeps an invalid percent-encoded search term instead of throwing', () => {
      expect(legacyRisonToLibraryUrlState("(searchTerm:'100%')").search).toBe('100%');
    });

    it('coerces a single type id and ignores a non-object blob', () => {
      expect(legacyRisonToLibraryUrlState('(types:decision)').filters.type).toEqual(['decision']);
      expect(legacyRisonToLibraryUrlState("'hello'").search).toBe('');
    });

    it('falls back to the canonical library path instead of throwing', () => {
      expect(legacyLibraryRedirectUrl(new URL('http://localhost/library?q=(%%%'))).toBe(
        '/library?sort=creationDate&order=desc'
      );
    });
  });
});
