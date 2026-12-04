import React from 'react';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { DisplayPill } from '../../DisplayPills.js';
import { PXTable } from '../../../types.js';

const TemplateCell = ({
  cell,
}: CellContext<TableFeatures, PXTable, PXTable['targetTemplate'] | PXTable['sourceTemplate']>) => (
  <div className="flex flex-wrap gap-2">
    <div className="whitespace-nowrap">
      <DisplayPill color={cell.getValue().color}>
        <span className="text-xs font-medium">{cell.getValue().name}</span>
      </DisplayPill>
    </div>
  </div>
);

export { TemplateCell };
