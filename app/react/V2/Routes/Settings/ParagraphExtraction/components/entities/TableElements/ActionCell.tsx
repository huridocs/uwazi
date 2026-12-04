import React from 'react';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Link } from 'react-router';
import { Translate } from '#app/I18N/index.js';
import { Button } from '#V2/Components/UI/index.js';
import { TablePXEntityRow } from '#V2/shared/ParagraphExtractionTypes.js';

const ActionCell = ({
  cell,
}: CellContext<TableFeatures, TablePXEntityRow, TablePXEntityRow['entity']['sharedId']>) => (
  <div className="flex gap-2 justify-end">
    <Link to={`${cell.getValue()}/paragraphs`}>
      <Button className="leading-4" variant="secondary">
        <Translate>View</Translate>
      </Button>
    </Link>
  </div>
);

export { ActionCell };
