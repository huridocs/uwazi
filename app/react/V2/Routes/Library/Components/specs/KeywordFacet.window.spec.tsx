/**
 * @jest-environment jsdom
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderFacet, rowLabels } from './keywordFacetHarness.js';

const commonLookupPage = Array.from({ length: 6 }, (_, index) => ({
  id: `c${index}`,
  label: `Common ${index}`,
  count: 20 - index,
}));

describe('KeywordFacet window', () => {
  it('pins the selected row when an expanded list shrinks to the cap', async () => {
    const user = userEvent.setup();
    const many = [
      { id: 'low', label: 'Low', count: 1 },
      ...Array.from({ length: 11 }, (_, index) => ({
        id: `o${index}`,
        label: `Option ${index}`,
        count: 20 - index,
      })),
    ];
    const props = { sort: true, optionsCap: 10, selected: ['low'], buckets: many };
    const { rerender } = renderFacet(props);
    await user.click(screen.getByRole('button', { name: /Load more/i }));
    expect(rowLabels()[0]).toBe('Option 020');

    rerender({
      ...props,
      buckets: [
        { id: 'low', label: 'Low', count: 1 },
        { id: 'a', label: 'Alpha', count: 9 },
        { id: 'b', label: 'Beta', count: 8 },
        { id: 'c', label: 'Cedar', count: 7 },
        { id: 'd', label: 'Delta', count: 6 },
        { id: 'e', label: 'Echo', count: 5 },
      ],
    });
    expect(rowLabels()[0]).toBe('Low1');
  });

  it('keeps a collapsed selected group closed when search hides it', async () => {
    const user = userEvent.setup();
    renderFacet({
      optionsCap: 1,
      selected: ['ES'],
      buckets: [
        {
          id: 'eu',
          label: 'Europe',
          count: 3,
          values: [{ id: 'ES', label: 'Spain', count: 1 }],
        },
        {
          id: 'af',
          label: 'Africa',
          count: 1,
          values: [{ id: 'KE', label: 'Kenya', count: 1 }],
        },
      ],
    });
    const europeRow = screen.getByText('Europe').closest('div');
    await user.click(within(europeRow!).getByRole('button', { name: 'Collapse' }));
    await user.type(screen.getByRole('searchbox'), 'kenya');
    await user.clear(screen.getByRole('searchbox'));
    expect(screen.queryByText('Spain')).not.toBeInTheDocument();
  });

  it('keeps a checked lookup hit after the search is cleared', async () => {
    const user = userEvent.setup();
    const props = {
      lookup: jest.fn(async (term: string) =>
        term === 'rare'
          ? { buckets: [{ id: 'rare', label: 'Rare Court', count: 1 }], total: 1 }
          : { buckets: commonLookupPage, total: 200 }
      ),
      sort: true,
      optionsCap: 1,
      buckets: [],
    };
    const { rerender } = renderFacet(props);
    await screen.findByText('Common 0');
    await user.type(screen.getByRole('searchbox'), 'rare');
    await screen.findByText('Rare Court');
    rerender({ ...props, selected: ['rare'] });
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(await screen.findByText('Rare Court')).toBeInTheDocument();
  });

  it('ignores a collapse click while search is holding the group open', async () => {
    const user = userEvent.setup();
    renderFacet({
      optionsCap: 1,
      buckets: [
        {
          id: 'eu',
          label: 'Europe',
          count: 2,
          values: [
            { id: 'ES', label: 'Spain', count: 1 },
            { id: 'FR', label: 'France', count: 1 },
          ],
        },
        { id: 'af', label: 'Africa', count: 1 },
      ],
    });
    await user.type(screen.getByRole('searchbox'), 'spain');
    const europeRow = screen.getByText('Europe').closest('div');
    await user.click(within(europeRow!).getByRole('button', { name: 'Collapse' }));
    await user.clear(screen.getByRole('searchbox'));
    expect(screen.queryByText('Spain')).not.toBeInTheDocument();
  });
});
