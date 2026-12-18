/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';
import type { Params } from '#errors';

export abstract class DatavizError extends ApplicationError<Params> {
  constructor({
    code,
    template,
    params = {},
    cause,
  }: {
    code: string;
    template: string;
    params?: Params;
    cause?: unknown;
  }) {
    super({ code, template, params, cause });
  }
}

export class DatavizNotFoundError extends DatavizError {
  constructor(datavizId: string) {
    super({
      code: 'DATAVIZ_NOT_FOUND',
      template: 'Dataviz not found: {datavizId}',
      params: { datavizId },
    });
  }
}

export class DatavizInvalidQueryError extends DatavizError {
  constructor({ code, template, cause }: { code: string; template: string; cause?: unknown }) {
    super({ code, template, cause });
  }

  static nameRequired() {
    return new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.name_required',
      template: 'Dataviz name is required',
    });
  }

  static sourceRequired() {
    return new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.source_required',
      template: 'At least one data source is required',
    });
  }

  static measureRequired() {
    return new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.measure_required',
      template: 'At least one measure is required',
    });
  }

  static dimensionRequired() {
    return new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.dimension_required',
      template: 'At least one dimension is required for this measure',
    });
  }

  static relationshipJoinNotSupported() {
    return new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.relationship_join_not_supported',
      template: 'Relationship joins are not supported yet',
    });
  }

  static manualCannotBeRefreshed() {
    return new DatavizInvalidQueryError({
      code: 'dataviz.invalid_query.manual_cannot_be_refreshed',
      template: 'Manual data visualizations cannot be refreshed',
    });
  }
}

export class DatavizLiveNotAllowedError extends DatavizError {
  constructor(reasons: string[]) {
    super({
      code: 'DATAVIZ_LIVE_NOT_ALLOWED',
      template: 'Live refresh is not allowed for this configuration',
      params: { reasons: reasons.join(', ') },
    });
  }
}

export class DatavizProcessingError extends DatavizError {
  constructor(datavizId: string) {
    super({
      code: 'DATAVIZ_PROCESSING',
      template: 'Dataviz snapshot is being refreshed: {datavizId}',
      params: { datavizId },
    });
  }
}

export class DatavizQueryTimeoutError extends DatavizError {
  constructor() {
    super({
      code: 'DATAVIZ_QUERY_TIMEOUT',
      template: 'Dataviz query timed out',
    });
  }
}

export class DatavizUnauthorizedError extends DatavizError {
  constructor() {
    super({
      code: 'DATAVIZ_UNAUTHORIZED',
      template: 'Unauthorized',
    });
  }
}

export class DatavizSnapshotUnavailableError extends DatavizError {
  constructor(datavizId: string) {
    super({
      code: 'DATAVIZ_SNAPSHOT_UNAVAILABLE',
      template: 'No snapshot available for public embed: {datavizId}',
      params: { datavizId },
    });
  }
}

export class DatavizDuplicateNameError extends DatavizError {
  constructor(name: string) {
    super({
      code: 'DATAVIZ_DUPLICATE_NAME',
      template: 'A dataviz named "{name}" already exists',
      params: { name },
    });
  }
}
