import { SchemaMigrationReleaseCheck } from '../SchemaMigrationReleaseCheck.js';

const MIGRATIONS = 'app/api/core/infrastructure/postgresql/schema_migrations';

describe('SchemaMigrationReleaseCheck', () => {
  describe('parseNameStatus', () => {
    it('reads the status and path of each line of `git diff --name-status`', () => {
      const output = `A\t${MIGRATIONS}/051-add-column.sql\nM\tapp/api/csv.v2/domain/CsvImport.ts\n\n`;

      expect(SchemaMigrationReleaseCheck.parseNameStatus(output)).toEqual([
        { status: 'A', path: `${MIGRATIONS}/051-add-column.sql` },
        { status: 'M', path: 'app/api/csv.v2/domain/CsvImport.ts' },
      ]);
    });
  });

  describe('check', () => {
    it('passes a change that adds no schema migration', () => {
      const result = SchemaMigrationReleaseCheck.check([
        { status: 'M', path: 'app/api/csv.v2/domain/CsvImport.ts' },
      ]);

      expect(result).toEqual({ passes: true, newMigrations: [], blockingFiles: [] });
    });

    it('passes a new schema migration shipped with only what belongs to it', () => {
      const result = SchemaMigrationReleaseCheck.check([
        { status: 'A', path: `${MIGRATIONS}/051-add-column.sql` },
        { status: 'A', path: `${MIGRATIONS}/specs/051-add-column.spec.ts` },
        { status: 'M', path: 'app/api/infrastructure/blank_state/data/blank_state.uwazidump' },
        { status: 'M', path: 'package.json' },
        { status: 'M', path: 'docs/backend/migrations.md' },
      ]);

      expect(result).toEqual({
        passes: true,
        newMigrations: [`${MIGRATIONS}/051-add-column.sql`],
        blockingFiles: [],
      });
    });

    it('fails a new schema migration shipped with application code', () => {
      const result = SchemaMigrationReleaseCheck.check([
        { status: 'A', path: `${MIGRATIONS}/051-add-column.sql` },
        {
          status: 'M',
          path: 'app/api/csv.v2/infrastructure/postgresql/PostgresCsvImportMapper.ts',
        },
        { status: 'A', path: 'app/react/V2/Routes/Settings/Imports/Imports.tsx' },
      ]);

      expect(result).toEqual({
        passes: false,
        newMigrations: [`${MIGRATIONS}/051-add-column.sql`],
        blockingFiles: [
          'app/api/csv.v2/infrastructure/postgresql/PostgresCsvImportMapper.ts',
          'app/react/V2/Routes/Settings/Imports/Imports.tsx',
        ],
      });
    });

    it('does not treat a Postgres data migration as a schema migration', () => {
      const result = SchemaMigrationReleaseCheck.check([
        { status: 'A', path: `${MIGRATIONS}/052-backfill-column.ts` },
        { status: 'M', path: 'app/api/csv.v2/domain/CsvImport.ts' },
      ]);

      expect(result.passes).toBe(true);
    });

    it('does not treat a change to an existing schema migration as a new one', () => {
      const result = SchemaMigrationReleaseCheck.check([
        { status: 'M', path: `${MIGRATIONS}/050-files-size-bigint.sql` },
        { status: 'M', path: 'app/api/files/infrastructure/FilesDataSource.ts' },
      ]);

      expect(result.passes).toBe(true);
    });
  });

  describe('report', () => {
    it('names the new migrations and the files that must ship in a later release', () => {
      const report = SchemaMigrationReleaseCheck.report({
        passes: false,
        newMigrations: [`${MIGRATIONS}/051-add-column.sql`],
        blockingFiles: ['app/api/csv.v2/domain/CsvImport.ts'],
      });

      expect(report).toContain(`${MIGRATIONS}/051-add-column.sql`);
      expect(report).toContain('app/api/csv.v2/domain/CsvImport.ts');
      expect(report).toContain('docs/backend/migrations.md');
    });
  });
});
