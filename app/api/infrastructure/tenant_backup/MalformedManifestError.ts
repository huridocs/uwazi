import { ApplicationError } from '#errors';
import type { Params } from '#errors';

/**
 * The import stream is empty or its manifest line cannot be parsed.
 *
 * CLI only. @untranslated
 */
export class MalformedManifestError extends ApplicationError<Params> {
  constructor({ template, params = {} }: { template: string; params?: Params }) {
    super({ code: 'tenant_backup.malformed_manifest', template, params });
  }

  static notJson() {
    return new MalformedManifestError({
      template: 'The first line of the import stream is not JSON.',
    });
  }

  static invalid(reason: string, path: string) {
    return path
      ? new MalformedManifestError({
          template: 'Invalid manifest at {path}: {reason}',
          params: { path, reason },
        })
      : new MalformedManifestError({
          template: 'Invalid manifest: {reason}',
          params: { reason },
        });
  }

  static withOtherColumns(table: string) {
    return new MalformedManifestError({
      template: "Manifest columns for '{table}' do not match the schema.",
      params: { table },
    });
  }
}
