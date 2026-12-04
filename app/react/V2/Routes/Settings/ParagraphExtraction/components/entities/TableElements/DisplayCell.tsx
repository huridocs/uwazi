import React from 'react';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { TablePXEntityRow } from '#V2/shared/ParagraphExtractionTypes.js';

const DisplayCell = <V extends string | number | undefined>({
  cell,
}: CellContext<TableFeatures, TablePXEntityRow, V>) => (
  <span className="text-xs font-medium text-ink">{cell.getValue()}</span>
);

export { DisplayCell };
