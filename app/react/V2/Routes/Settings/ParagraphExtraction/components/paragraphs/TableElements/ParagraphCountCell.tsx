import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { TablePXEntityParagraphRow } from '#V2/shared/ParagraphExtractionTypes.js';
import React from 'react';

const ParagraphCountCell = ({
  cell,
}: CellContext<
  TableFeatures,
  TablePXEntityParagraphRow,
  TablePXEntityParagraphRow['paragraphNumber']
>) => (
  <span className="text-xs font-medium text-ink text-center flex items-center">
    {cell.getValue()}
  </span>
);

export { ParagraphCountCell };
