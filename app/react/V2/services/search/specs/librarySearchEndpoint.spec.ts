import { fromSearchEndpointResult, toSearchEndpointQuery } from '../librarySearchEndpoint.js';

describe('librarySearchEndpoint', () => {
  it('maps compact library query to GET /api/search', () => {
    expect(
      toSearchEndpointQuery({
        searchTerm: 'batman',
        templateIds: ['t1'],
        filters: { country: ['ES', 'FR'], year: ['2020', '2021'] },
        publishedStatus: 'all',
        from: 0,
        limit: 10,
        sort: 'title',
        order: 'asc',
      })
    ).toEqual({
      searchTerm: 'batman',
      types: ['t1'],
      filters: {
        country: { values: ['ES', 'FR'] },
        year: { from: 2020, to: 2021 },
      },
      from: 0,
      limit: 10,
      sort: 'title',
      order: 'asc',
      includeUnpublished: true,
      unpublished: false,
      aggregatePublishingStatus: true,
      include: ['permissions'],
    });
  });

  it('maps published and restricted to includeUnpublished / unpublished', () => {
    expect(toSearchEndpointQuery({ publishedStatus: 'published' })).toMatchObject({
      includeUnpublished: false,
      unpublished: false,
    });
    expect(toSearchEndpointQuery({ publishedStatus: 'restricted' })).toMatchObject({
      includeUnpublished: false,
      unpublished: true,
    });
  });

  it('maps search aggregations to library facet labels', () => {
    expect(
      fromSearchEndpointResult({
        rows: [{ _id: '1', sharedId: 'a', title: 'Case', template: 't1', language: 'en' }],
        totalRows: 1,
        aggregations: {
          all: {
            _types: {
              buckets: [{ key: 't1', filtered: { doc_count: 1 } }],
            },
            _published: {
              buckets: [
                { key: 'true', filtered: { doc_count: 4 } },
                { key: 'false', filtered: { doc_count: 2 } },
              ],
            },
            country: {
              buckets: [
                {
                  key: 'eu',
                  label: 'Europe',
                  filtered: { doc_count: 3 },
                  values: [{ key: 'ES', label: 'Spain', filtered: { doc_count: 1 } }],
                },
                { key: 'missing', filtered: { doc_count: 2 } },
                { key: 'empty', label: 'Empty', filtered: { doc_count: 0 } },
              ],
            },
          },
        },
      })
    ).toEqual({
      rows: [{ _id: '1', sharedId: 'a', title: 'Case', template: 't1', language: 'en' }],
      totalRows: 1,
      aggregations: {
        templates: [{ id: 't1', count: 1 }],
        published: { published: 4, restricted: 2 },
        permissions: { read: [], write: [] },
        properties: {
          country: [
            {
              id: 'eu',
              label: 'Europe',
              count: 3,
              values: [{ id: 'ES', label: 'Spain', count: 1 }],
            },
            { id: 'missing', count: 2 },
          ],
        },
      },
    });
  });

  it('keeps nested aggregations under the parent property instead of leaking keys', () => {
    const result = fromSearchEndpointResult({
      aggregations: {
        all: {
          causa: {
            numero: {
              buckets: [{ key: '1.1', filtered: { total: { filtered: { doc_count: 4 } } } }],
            },
            fecha: {
              buckets: [{ key: '2020', filtered: { doc_count: 2 } }],
            },
          },
          numero: {
            type: 'nested',
            buckets: [{ key: '1.1', filtered: { doc_count: 4 } }],
          },
        },
      },
    });

    expect(result.aggregations.properties.numero).toBeUndefined();
    expect(result.aggregations.properties.causa).toEqual([
      { id: 'numero', label: 'numero', count: 4, values: [{ id: '1.1', count: 4 }] },
      { id: 'fecha', label: 'fecha', count: 2, values: [{ id: '2020', count: 2 }] },
    ]);
  });

  it('maps nested dotted URL filters to the search endpoint nested shape', () => {
    expect(
      toSearchEndpointQuery({
        filters: { 'causa.numero': ['1.1', '2.1'], country: ['ES'] },
      })
    ).toMatchObject({
      filters: {
        causa: { properties: { numero: { values: ['1.1', '2.1'] } } },
        country: 'ES',
      },
    });
  });

  it('omits empty and whitespace-only filter values so GET /api/search is not sent values:[""]', () => {
    expect(
      toSearchEndpointQuery({
        filters: { method: [''], title: ['   '], country: ['ES', ''] },
      })
    ).toEqual(
      expect.objectContaining({
        filters: { country: 'ES' },
      })
    );
    expect(
      toSearchEndpointQuery({
        filters: { method: [''], 'causa.numero': [''] },
      }).filters
    ).toEqual({});
  });

  it('maps open-ended date ranges to V1 {from,to} with nulls and seconds', () => {
    expect(
      toSearchEndpointQuery({
        filters: { daterange: ['1796083200000', ''] },
      }).filters
    ).toEqual({ daterange: { from: 1796083200, to: null } });
    expect(
      toSearchEndpointQuery({
        filters: { date: ['', '1796083200'] },
      }).filters
    ).toEqual({ date: { from: null, to: 1796083200 } });
    expect(
      toSearchEndpointQuery({
        filters: { date: ['1704067200', '1735689600'] },
      }).filters
    ).toEqual({ date: { from: 1704067200, to: 1735689600 } });
  });

  it('treats a lone millisecond date timestamp as an open-ended from bound (legacy compact URL)', () => {
    expect(
      toSearchEndpointQuery({
        filters: { daterange: ['1796083200000'] },
      }).filters
    ).toEqual({ daterange: { from: 1796083200, to: null } });
  });

  it('does not treat a lone seconds-scale numeric as a date range', () => {
    expect(
      toSearchEndpointQuery({
        filters: { amount: ['1796083200'] },
      }).filters
    ).toEqual({ amount: '1796083200' });
  });

  it('sends a single text value as a string, matching V1 /api/search text filters', () => {
    expect(toSearchEndpointQuery({ filters: { method: ['oral hearing'] } }).filters).toEqual({
      method: 'oral hearing',
    });
  });

  it('passes geolocation through to GET /api/search', () => {
    expect(toSearchEndpointQuery({ geolocation: true, from: 0, limit: 9999 })).toMatchObject({
      geolocation: true,
      from: 0,
      limit: 9999,
    });
    expect(toSearchEndpointQuery({ searchTerm: 'batman' }).geolocation).toBeUndefined();
  });

  it('sets and:true on list filters named in andFilters (V1 AND)', () => {
    expect(
      toSearchEndpointQuery({
        filters: { descriptores: ['d1', 'd2'], country: ['ES'] },
        andFilters: ['descriptores'],
      })
    ).toMatchObject({
      filters: {
        descriptores: { values: ['d1', 'd2'], and: true },
        country: 'ES',
      },
    });
  });

  it('sends assignee permissions as customFilters and asks admins for user aggregations', () => {
    expect(
      toSearchEndpointQuery({
        permissionFilters: [
          { refId: 'user1', level: 'read' },
          { refId: 'group1', level: 'write' },
        ],
        permissionsAnd: true,
        aggregatePermissionsByUsers: true,
      })
    ).toMatchObject({
      aggregatePermissionsByUsers: true,
      customFilters: {
        permissions: {
          and: true,
          values: [
            { refId: 'user1', level: 'read' },
            { refId: 'group1', level: 'write' },
          ],
        },
      },
    });
  });

  it('maps permission aggregations and keeps them out of property facets', () => {
    const result = fromSearchEndpointResult({
      aggregations: {
        all: {
          '_permissions.read': {
            buckets: [
              { key: 'user1', label: 'afarah', filtered: { doc_count: 4 } },
              { key: 'group1', label: 'Litigation', icon: 'users', filtered: { doc_count: 2 } },
            ],
          },
          '_permissions.write': {
            buckets: [
              { key: 'group1', label: 'Litigation', icon: 'users', filtered: { doc_count: 1 } },
            ],
          },
        },
      },
    });

    expect(result.aggregations.properties['_permissions.read']).toBeUndefined();
    expect(result.aggregations.properties['_permissions.write']).toBeUndefined();
    expect(result.aggregations.permissions).toEqual({
      read: [
        { id: 'user1', label: 'afarah', count: 4, group: false },
        { id: 'group1', label: 'Litigation', count: 2, group: true },
      ],
      write: [{ id: 'group1', label: 'Litigation', count: 1, group: true }],
    });
  });

  it('forwards field projection and includeFiles to GET /api/search', () => {
    expect(
      toSearchEndpointQuery({
        searchTerm: 'Colom',
        templateIds: ['country'],
        fields: ['title', 'sharedId', 'template'],
      })
    ).toMatchObject({
      searchTerm: 'Colom',
      types: ['country'],
      fields: ['title', 'sharedId', 'template'],
    });
    expect(
      toSearchEndpointQuery({
        fields: ['title', 'sharedId'],
        includeFiles: true,
      })
    ).toMatchObject({
      fields: ['title', 'sharedId', 'documents', 'attachments'],
    });
  });
});

describe('library facet icons', () => {
  it('keeps an entity icon on a facet bucket', () => {
    const result = fromSearchEndpointResult({
      aggregations: {
        all: {
          related: {
            buckets: [
              {
                key: 'e1',
                label: 'Test1',
                icon: { _id: 'star', type: 'Icons', label: 'Star' },
                filtered: { doc_count: 1 },
              },
            ],
          },
        },
      },
    });

    expect(result.aggregations.properties.related).toEqual([
      {
        id: 'e1',
        label: 'Test1',
        count: 1,
        icon: { _id: 'star', type: 'Icons', label: 'Star' },
      },
    ]);
  });
});

describe('librarySearchEndpoint missing filter', () => {
  it('sends a selected missing id as a scalar filter', () => {
    expect(toSearchEndpointQuery({ filters: { country: ['missing'] } }).filters).toEqual({
      country: 'missing',
    });
  });
});
