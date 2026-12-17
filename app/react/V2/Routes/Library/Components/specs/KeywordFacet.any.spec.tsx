/**
 * @jest-environment jsdom
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderFacet, rowLabels } from './keywordFacetHarness.js';

describe('KeywordFacet Any window', () => {
  it('keeps the last option visible when Any is selected', () => {
    renderFacet({
      optionsCap: 2,
      selected: ['any'],
      buckets: [
        {
          id: 'alpha',
          label: 'Alpha',
          count: 3,
          values: [{ id: 'child', label: 'Child', count: 1 }],
        },
        { id: 'beta', label: 'Beta', count: 2 },
        { id: 'any', label: 'Any', count: 1 },
      ],
    });

    expect(rowLabels()).toEqual(['Any1', 'Alpha3', 'Beta2']);
    expect(screen.queryByRole('button', { name: /Load more/i })).not.toBeInTheDocument();
  });

  it('can collapse a list that includes a selected Any', async () => {
    const user = userEvent.setup();
    renderFacet({
      optionsCap: 2,
      selected: ['any'],
      buckets: [
        {
          id: 'alpha',
          label: 'Alpha',
          count: 4,
          values: [{ id: 'child', label: 'Child', count: 1 }],
        },
        { id: 'beta', label: 'Beta', count: 3 },
        { id: 'cedar', label: 'Cedar', count: 2 },
        { id: 'any', label: 'Any', count: 1 },
      ],
    });

    await user.click(screen.getByRole('button', { name: /Load more/i }));
    expect(screen.getByRole('button', { name: /Show less/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Show less/i }));
    expect(rowLabels()).toEqual(['Any1', 'Alpha4', 'Beta3']);
  });

  it('hides Any when the search does not match it', async () => {
    const user = userEvent.setup();
    renderFacet({
      optionsCap: 1,
      buckets: [
        {
          id: 'eu',
          label: 'Europe',
          count: 3,
          values: [{ id: 'es', label: 'Spain', count: 1 }],
        },
        { id: 'af', label: 'Africa', count: 2 },
        { id: 'any', label: 'Any', count: 5 },
      ],
    });

    await user.type(screen.getByRole('searchbox'), 'eur');
    expect(screen.getByText('Europe')).toBeInTheDocument();
    expect(screen.queryByText('Any')).not.toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'zzznomatch');
    expect(screen.getByText('No matches.')).toBeInTheDocument();
    expect(screen.queryByText('Any')).not.toBeInTheDocument();
  });

  it('shows No matches on a flat list when only Any was left', async () => {
    const user = userEvent.setup();
    renderFacet({
      optionsCap: 1,
      buckets: [
        { id: 'a', label: 'Alpha', count: 2 },
        { id: 'b', label: 'Beta', count: 1 },
        { id: 'any', label: 'Any', count: 3 },
      ],
    });

    await user.type(screen.getByRole('searchbox'), 'zzznomatch');
    expect(screen.getByText('No matches.')).toBeInTheDocument();
  });
});
