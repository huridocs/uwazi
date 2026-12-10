/**
 * The contract points at a field with a dotted path (`body.date`). Validators speak JSON Pointer
 * (RFC 6901, `/body/date`), and so does the legacy body, which keeps it until clients migrate.
 */
class FieldPointer {
  static fromPath(path: readonly (string | number)[]): string {
    return path.join('.');
  }

  static fromJsonPointer(jsonPointer: string): string {
    if (!jsonPointer) return '';
    return FieldPointer.fromPath(
      jsonPointer
        .slice(1)
        .split('/')
        .map(segment => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
    );
  }

  static toJsonPointer(pointer: string): string {
    if (!pointer) return '';
    return pointer
      .split('.')
      .map(segment => `/${segment.replaceAll('~', '~0').replaceAll('/', '~1')}`)
      .join('');
  }
}

export { FieldPointer };
