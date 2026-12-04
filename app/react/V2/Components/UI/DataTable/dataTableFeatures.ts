import { columnResizingFeature, columnSizingFeature, tableFeatures } from '@tanstack/react-table';
import { features } from '../Table/tableFeatures.js';

const dataTableFeatures = tableFeatures({
  ...features,
  columnSizingFeature,
  columnResizingFeature,
});

type DataTableFeatures = typeof dataTableFeatures;

export type { DataTableFeatures };
export { dataTableFeatures };
