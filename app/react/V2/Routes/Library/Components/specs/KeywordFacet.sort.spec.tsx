/**
 * @jest-environment jsdom
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ClientTranslationSchema } from '#app/istore.js';
import { renderFacet, rowLabels } from './keywordFacetHarness.js';

const topicTranslations: ClientTranslationSchema[] = [
  {
    locale: 'es',
    contexts: [
      {
        id: 'topics',
        label: 'Topics',
        values: { Alpha: 'Zulu', Beta: 'Amber' },
      },
    ],
  },
];

const topicBuckets = [
  { id: 'a', label: 'Alpha', count: 2 },
  { id: 'b', label: 'Beta', count: 2 },
];

describe('KeywordFacet sort', () => {
  it('sorts options by count, higher to lower, then label', () => {
    renderFacet({
      buckets: [
        { id: 'hr', label: 'Human Rights', count: 1 },
        { id: 'dl', label: 'Dalai Lama', count: 2 },
        { id: 'rf', label: 'Religious Freedom', count: 2 },
        { id: 'ic', label: 'Individual Cases', count: 2 },
        { id: 'pl', label: 'Panchen Lama', count: 1 },
        { id: 'bs', label: 'Boarding schools', count: 1 },
        { id: 'si', label: 'Self-immolations', count: 1 },
        { id: 'ed', label: 'Education', count: 1 },
        { id: 'missing', label: 'No label', count: 9 },
      ],
    });

    expect(rowLabels()).toEqual([
      'Dalai Lama2',
      'Individual Cases2',
      'Religious Freedom2',
      'Boarding schools1',
      'Education1',
      'Human Rights1',
      'Panchen Lama1',
      'Self-immolations1',
      'No Label9',
    ]);
  });

  it('sorts lookup options by count, higher to lower, then label', async () => {
    const lookup = jest.fn(async () => ({
      buckets: [
        { id: 'b', label: 'Beta', count: 1 },
        { id: 'a', label: 'Alpha', count: 4 },
        { id: 'c', label: 'Cedar', count: 4 },
      ],
      total: 3,
    }));
    renderFacet({ lookup, buckets: [] });

    expect(await screen.findByText('Alpha')).toBeInTheDocument();
    expect(rowLabels()).toEqual(['Alpha4', 'Cedar4', 'Beta1']);
  });

  it('sorts child values by count, higher to lower, then label', () => {
    renderFacet({
      defaultExpanded: true,
      buckets: [
        {
          id: 'parent',
          label: 'Parent',
          count: 3,
          values: [
            { id: 'z', label: 'Zulu', count: 5 },
            { id: 'a', label: 'Alpha', count: 1 },
          ],
        },
      ],
    });

    expect(rowLabels()).toEqual(['Parent3', 'Zulu5', 'Alpha1']);
  });

  it('pins a selected lower count first while the list is collapsed', () => {
    renderFacet({
      selected: ['low'],
      buckets: [
        { id: 'high', label: 'High', count: 5 },
        { id: 'low', label: 'Low', count: 1 },
        { id: 'mid', label: 'Mid', count: 3 },
      ],
    });

    expect(rowLabels()).toEqual(['Low1', 'High5', 'Mid3']);
  });

  it('keeps count order when every option is shown', async () => {
    const user = userEvent.setup();
    renderFacet({
      optionsCap: 2,
      selected: ['low'],
      buckets: [
        { id: 'high', label: 'High', count: 5 },
        { id: 'mid', label: 'Mid', count: 3 },
        { id: 'low', label: 'Low', count: 1 },
      ],
    });

    await user.click(screen.getByRole('button', { name: /Load more/i }));
    expect(rowLabels()).toEqual(['High5', 'Mid3', 'Low1']);
  });

  it('sorts a collapsed relationship list of at least five options by count', () => {
    renderFacet({
      sort: true,
      selected: ['low'],
      buckets: [
        { id: 'c', label: 'Cedar', count: 1 },
        { id: 'a', label: 'Alpha', count: 4 },
        { id: 'e', label: 'Echo', count: 2 },
        { id: 'b', label: 'Beta', count: 3 },
        { id: 'low', label: 'Low', count: 1 },
      ],
    });

    expect(rowLabels()).toEqual(['Low1', 'Alpha4', 'Beta3', 'Echo2', 'Cedar1']);
  });

  it('sorts a short relationship list by count, higher to lower, then label', () => {
    renderFacet({
      sort: true,
      selected: ['low'],
      buckets: [
        { id: 'c', label: 'Cedar', count: 9 },
        { id: 'a', label: 'Alpha', count: 1 },
        { id: 'low', label: 'Low', count: 1 },
        { id: 'b', label: 'Beta', count: 4 },
      ],
    });

    expect(rowLabels()).toEqual(['Cedar9', 'Beta4', 'Alpha1', 'Low1']);
  });

  it('sorts an expanded relationship list by count, higher to lower, then label', async () => {
    const user = userEvent.setup();
    renderFacet({
      sort: true,
      optionsCap: 5,
      selected: ['low'],
      buckets: [
        { id: 'c', label: 'Cedar', count: 1 },
        { id: 'a', label: 'Alpha', count: 4 },
        { id: 'e', label: 'Echo', count: 2 },
        { id: 'b', label: 'Beta', count: 3 },
        { id: 'd', label: 'Delta', count: 2 },
        { id: 'low', label: 'Low', count: 1 },
      ],
    });

    await user.click(screen.getByRole('button', { name: /Load more/i }));
    expect(rowLabels()).toEqual(['Alpha4', 'Beta3', 'Delta2', 'Echo2', 'Cedar1', 'Low1']);
  });
});

describe('KeywordFacet selected and translated order', () => {
  it('pins a group when one of its values is selected', () => {
    renderFacet({
      optionsCap: 1,
      selected: ['child'],
      buckets: [
        { id: 'high', label: 'High', count: 9 },
        {
          id: 'group',
          label: 'Group',
          count: 1,
          values: [{ id: 'child', label: 'Child', count: 1 }],
        },
      ],
    });

    expect(rowLabels()).toEqual(['Group1', 'Child1']);
  });

  it('keeps every selected option visible past the cap', () => {
    renderFacet({
      optionsCap: 1,
      selected: ['a', 'b', 'c'],
      buckets: [
        { id: 'top', label: 'Top', count: 9 },
        { id: 'a', label: 'Alpha', count: 1 },
        { id: 'b', label: 'Beta', count: 1 },
        { id: 'c', label: 'Cedar', count: 1 },
      ],
    });

    expect(rowLabels()).toEqual(['Alpha1', 'Beta1', 'Cedar1']);
  });

  it('places an unselected missing value last inside its group', () => {
    renderFacet({
      defaultExpanded: true,
      buckets: [
        {
          id: 'parent',
          label: 'Parent',
          count: 3,
          values: [
            { id: 'missing', label: 'No label', count: 9 },
            { id: 'a', label: 'Alpha', count: 1 },
          ],
        },
      ],
    });

    expect(rowLabels()).toEqual(['Parent3', 'Alpha1', 'No Label9']);
  });

  it('orders equal counts by the translated label', () => {
    renderFacet({
      locale: 'es',
      localeTranslations: topicTranslations,
      valueContext: 'topics',
      buckets: topicBuckets,
    });

    expect(rowLabels()).toEqual(['Amber2', 'Zulu2']);
  });

  it('finds an option by its translated label', async () => {
    const user = userEvent.setup();
    renderFacet({
      locale: 'es',
      localeTranslations: topicTranslations,
      valueContext: 'topics',
      optionsCap: 1,
      buckets: topicBuckets,
    });

    await user.type(screen.getByRole('searchbox'), 'zulu');
    expect(rowLabels()).toEqual(['Zulu2']);
  });

  it('keeps a selected Any option with the other selected rows', () => {
    renderFacet({
      selected: ['any'],
      buckets: [
        {
          id: 'group',
          label: 'Group',
          count: 9,
          values: [{ id: 'child', label: 'Child', count: 1 }],
        },
        { id: 'any', label: 'Any', count: 1 },
      ],
    });

    expect(rowLabels()).toEqual(['Any1', 'Group9']);
  });

  it('keeps equal labels in their incoming order', () => {
    renderFacet({
      defaultExpanded: true,
      buckets: [
        {
          id: 'a',
          label: 'Same',
          count: 2,
          values: [{ id: 'a1', label: 'First', count: 1 }],
        },
        {
          id: 'b',
          label: 'Same',
          count: 2,
          values: [{ id: 'b1', label: 'Second', count: 1 }],
        },
      ],
    });

    expect(rowLabels()).toEqual(['Same2', 'First1', 'Same2', 'Second1']);
  });
});
