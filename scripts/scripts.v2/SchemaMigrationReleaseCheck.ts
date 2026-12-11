type FileChange = { status: string; path: string };

type SchemaMigrationReleaseResult = {
  passes: boolean;
  newMigrations: string[];
  blockingFiles: string[];
};

const SCHEMA_MIGRATIONS_DIR = 'app/api/core/infrastructure/postgresql/schema_migrations/';
const NEW_SCHEMA_MIGRATION =
  /^app\/api\/core\/infrastructure\/postgresql\/schema_migrations\/\d+-[^/]+\.sql$/;

/**
 * A deploy starts the new backends before the Postgres schema migrations run, so code that reads
 * or writes what a new schema migration adds would serve traffic against a database without it.
 * A new schema migration therefore ships alone, one release before the code that depends on it.
 */
class SchemaMigrationReleaseCheck {
  private static readonly shipsWithMigration = [
    (path: string) => path.startsWith(SCHEMA_MIGRATIONS_DIR),
    (path: string) => path === 'app/api/infrastructure/blank_state/data/blank_state.uwazidump',
    (path: string) => path === 'package.json',
    (path: string) => path.startsWith('docs/') || path.endsWith('.md'),
  ];

  static parseNameStatus(output: string): FileChange[] {
    return output
      .split('\n')
      .filter(line => line.trim())
      .map(line => {
        const [status, path] = line.split('\t');
        return { status, path };
      });
  }

  static check(changes: FileChange[]): SchemaMigrationReleaseResult {
    const newMigrations = changes
      .filter(({ status, path }) => status === 'A' && NEW_SCHEMA_MIGRATION.test(path))
      .map(({ path }) => path);

    const blockingFiles = newMigrations.length
      ? changes
          .map(({ path }) => path)
          .filter(path => !this.shipsWithMigration.some(allowed => allowed(path)))
      : [];

    return { passes: blockingFiles.length === 0, newMigrations, blockingFiles };
  }

  static report({ newMigrations, blockingFiles }: SchemaMigrationReleaseResult): string {
    return [
      'This change adds a Postgres schema migration together with other code:',
      ...newMigrations.map(path => `  + ${path}`),
      '',
      'Deploys start the new backends before schema migrations run, so this code would serve',
      'traffic against a database that does not have the migration yet. Ship the migration in a',
      'release of its own, then the code below in a later one:',
      ...blockingFiles.map(path => `  - ${path}`),
      '',
      'See "Backward compatibility" in docs/backend/migrations.md. If the code truly does not',
      'depend on the migration, add the `schema-migration-with-code` label to the pull request.',
      '',
    ].join('\n');
  }
}

export type { FileChange, SchemaMigrationReleaseResult };
export { SchemaMigrationReleaseCheck };
