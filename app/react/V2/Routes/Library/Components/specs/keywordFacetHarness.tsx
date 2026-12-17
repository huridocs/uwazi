import React from 'react';
import { render, screen } from '@testing-library/react';
import { TestAtomStoreProvider } from '#V2/testing/TestAtomStoreProvider.js';
import { localeAtom, translationsAtom } from '#V2/atoms/index.js';
import type { ClientTranslationSchema } from '#app/istore.js';
import { translations } from '#app/stories/fixtures/referencesFixtures.js';
import type { LibraryFacetBucket } from '#shared/types/librarySearch.js';
import type { FacetLookup } from '../../lookupAggregation.js';
import { KeywordFacet } from '../KeywordFacet.js';

const rowLabels = () =>
  screen.getAllByRole('checkbox').map(box => box.closest('label')?.textContent ?? '');

type FacetHarnessProps = {
  buckets: LibraryFacetBucket[];
  selected?: string[];
  lookup?: FacetLookup;
  optionsCap?: number;
  sort?: boolean;
  defaultExpanded?: boolean;
  valueContext?: string;
  locale?: string;
  localeTranslations?: ClientTranslationSchema[];
};

const facetElement = (props: FacetHarnessProps) => (
  <TestAtomStoreProvider
    initialValues={[
      [localeAtom, props.locale ?? 'en'],
      [translationsAtom, props.localeTranslations ?? translations],
    ]}
  >
    <KeywordFacet
      title="Descriptores"
      buckets={props.buckets}
      selected={props.selected ?? []}
      onToggle={() => undefined}
      lookup={props.lookup}
      optionsCap={props.optionsCap}
      sort={props.sort}
      defaultExpanded={props.defaultExpanded}
      valueContext={props.valueContext}
    />
  </TestAtomStoreProvider>
);

const renderFacet = (props: FacetHarnessProps) => {
  const view = render(facetElement(props));
  return { ...view, rerender: (next: FacetHarnessProps) => view.rerender(facetElement(next)) };
};

export { renderFacet, rowLabels };
