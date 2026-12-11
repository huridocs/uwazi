import { ApplicationError } from '#errors';

/** Raised after every tenant was attempted when at least one tenant failed to cut over. */
class CutoverIncomplete extends ApplicationError<{ tenants: string }> {
  constructor(failures: { name: string; error: string }[]) {
    const tenants = failures.map(({ name, error }) => `${name} (${error})`).join('; ');
    super({
      code: 'cutover.incomplete',
      template:
        "Cutover incomplete: {tenants}. Clear each failed tenant's Postgres data with `uwazi db clear --tenant <name>` before retrying.",
      params: { tenants },
    });
  }
}

export { CutoverIncomplete };
