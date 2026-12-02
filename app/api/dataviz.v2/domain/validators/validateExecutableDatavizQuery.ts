import type { DatavizQuery } from '#shared/types/datavizSchema.js';
import { isMetricCountQuery } from '#shared/dataviz/metricCountQuery.js';
import { DatavizInvalidQueryError } from '../errors.js';

const validateQueryStructure = (query: DatavizQuery): void => {
  if (query.sources.length === 0) {
    throw DatavizInvalidQueryError.sourceRequired();
  }

  if (query.measures.length === 0) {
    throw DatavizInvalidQueryError.measureRequired();
  }

  if (query.dimensions.length === 0 && !isMetricCountQuery(query)) {
    throw DatavizInvalidQueryError.dimensionRequired();
  }

  if (query.join?.type === 'relationship') {
    throw DatavizInvalidQueryError.relationshipJoinNotSupported();
  }
};

/** @alias validateQueryStructure */
const validateExecutableDatavizQuery = (query: DatavizQuery): void => {
  validateQueryStructure(query);
};

export { validateExecutableDatavizQuery, validateQueryStructure };
