import type { DatavizManualDataPayload } from '#shared/types/datavizSchema.js';
import { parseManualDataPayload } from '#shared/dataviz/manualData.js';
import { DatavizInvalidQueryError } from '../errors.js';

const validateManualData = (manualData?: DatavizManualDataPayload): void => {
  try {
    parseManualDataPayload(manualData ?? {});
  } catch (error) {
    const template = error instanceof Error ? error.message : 'Invalid manual data';
    throw new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.manual_data',
      template,
      cause: error,
    });
  }
};

export { validateManualData };
