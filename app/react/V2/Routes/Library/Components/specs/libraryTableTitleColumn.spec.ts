import type { Template } from '#app/apiResponseTypes.js';
import { libraryTableColumns } from '../libraryTableColumns.js';

const labeled = [
  {
    _id: 'tpl-org',
    name: 'Organization',
    properties: [],
    commonProperties: [
      { _id: 'title-org', name: 'title', label: 'Organization name', type: 'text' },
    ],
  },
  {
    _id: 'tpl-person',
    name: 'Person',
    properties: [],
    commonProperties: [{ _id: 'title-person', name: 'title', label: 'Person name', type: 'text' }],
  },
] satisfies Template[];

const title = (ids: string[]) =>
  libraryTableColumns(labeled, ids).find(column => column.id === 'title');

describe('library table title column', () => {
  it('uses the filtered template title label', () => {
    expect(title(['tpl-org'])).toMatchObject({
      label: 'Organization name',
      translationContext: 'tpl-org',
    });
  });

  it('keeps the system title when no template or several templates are filtered', () => {
    expect(title([])).toMatchObject({ label: 'Title' });
    expect(title([])?.translationContext).toBeUndefined();
    expect(title(['tpl-org', 'tpl-person'])).toMatchObject({ label: 'Title' });
    expect(title(['tpl-org', 'tpl-person'])?.translationContext).toBeUndefined();
  });
});
