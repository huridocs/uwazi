import React from 'react';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { TablePXEntityParagraphRow } from '#V2/shared/ParagraphExtractionTypes.js';
import { Truncate } from '#app/V2/Components/UI/index.js';

const TextCell = ({
  cell,
}: CellContext<
  TableFeatures,
  TablePXEntityParagraphRow,
  TablePXEntityParagraphRow['paragraphText']
>) => {
  const text = cell.getValue();

  return (
    <Truncate
      maxLength={200}
      ellipsisPosition="center"
      tooltipClassname="text-xs text-ink inline-block max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-2xl min-w-32 whitespace-normal"
    >
      {text}
    </Truncate>
  );
};

export { TextCell };
