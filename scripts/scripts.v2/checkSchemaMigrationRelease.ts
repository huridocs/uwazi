import { execFileSync } from 'child_process';
import { SchemaMigrationReleaseCheck } from './SchemaMigrationReleaseCheck.js';

/**
 * `yarn check-schema-migration-release [base]` fails when the changes since `base`
 * (default `origin/production`) add a Postgres schema migration together with code.
 */
const base = process.argv[2] || 'origin/production';

const diff = execFileSync('git', ['diff', '--name-status', '--no-renames', `${base}...HEAD`], {
  encoding: 'utf8',
});

const result = SchemaMigrationReleaseCheck.check(SchemaMigrationReleaseCheck.parseNameStatus(diff));

if (!result.passes) {
  process.stderr.write(SchemaMigrationReleaseCheck.report(result));
  process.exit(1);
}
