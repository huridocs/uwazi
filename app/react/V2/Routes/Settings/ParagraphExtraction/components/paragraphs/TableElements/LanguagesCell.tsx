import React from 'react';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Pill } from '#app/V2/Components/UI/index.js';
import { TablePXEntityParagraphRow } from '#app/V2/shared/ParagraphExtractionTypes.js';

const LanguagesCell = ({
  cell,
}: CellContext<
  TableFeatures,
  TablePXEntityParagraphRow,
  TablePXEntityParagraphRow['language']
>) => (
  <div className="flex flex-wrap gap-2">
    {[cell.getValue()].map(value => (
      <div key={value} className="whitespace-nowrap uppercase text-xs font-medium">
        <Pill color="gray">{value}</Pill>
      </div>
    ))}
  </div>
);

export { LanguagesCell };
