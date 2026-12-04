import React from 'react';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { TablePXEntityRow } from '#V2/shared/ParagraphExtractionTypes.js';
import { PXEntityStatus } from '../PXEntityStatus.js';

const StatusCell = ({
  cell,
}: CellContext<TableFeatures, TablePXEntityRow, TablePXEntityRow['status']>) => (
  <div className="flex items-center gap-2">
    <PXEntityStatus status={cell.getValue().status} />
  </div>
);

export { StatusCell };
