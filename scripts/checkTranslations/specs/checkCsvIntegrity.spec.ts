import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { findCsvIntegrityProblems, parseCsvIntegrityArgs } from '../checkCsvIntegrity.js';

const makeFixture = async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'csv-integrity-'));
  const translationsDir = path.join(root, 'contents', 'ui-translations');
  await mkdir(translationsDir, { recursive: true });
  return { root, translationsDir };
};

const writeCsv = async (
  translationsDir: string,
  locale: string,
  entries: [string, string][]
): Promise<void> => {
  const header = { en: 'English', es: 'Spanish', fr: 'French' }[locale] ?? locale;
  const lines = [`Key,${header}`, ...entries.map(([key, value]) => `${key},${value}`)];
  await writeFile(path.join(translationsDir, `${locale}.csv`), `${lines.join('\n')}\n`);
};

describe('parseCsvIntegrityArgs', () => {
  it('parses --translations-dir and defaults to contents/ui-translations', () => {
    expect(parseCsvIntegrityArgs(['--translations-dir=i18n'])).toEqual({ translationsDir: 'i18n' });
    expect(parseCsvIntegrityArgs([])).toEqual({ translationsDir: 'contents/ui-translations' });
  });

  it('rejects unknown arguments', () => {
    expect(() => parseCsvIntegrityArgs(['--wat'])).toThrow('Unknown argument: --wat');
  });
});

describe('findCsvIntegrityProblems', () => {
  it('reports no problems when every CSV has the same key set', async () => {
    const { translationsDir } = await makeFixture();
    await writeCsv(translationsDir, 'en', [
      ['Save', 'Save'],
      ['Upload', 'Upload'],
    ]);
    await writeCsv(translationsDir, 'es', [
      ['Save', 'Guardar'],
      ['Upload', 'Subir'],
    ]);
    await writeCsv(translationsDir, 'fr', [
      ['Save', 'Enregistrer'],
      ['Upload', 'Téléverser'],
    ]);

    const result = await findCsvIntegrityProblems({ translationsDir });

    expect(result.problems).toEqual([]);
    expect(result.exitCode).toBe(0);
  });

  it('reports a length mismatch when a locale is missing a key', async () => {
    const { translationsDir } = await makeFixture();
    await writeCsv(translationsDir, 'en', [
      ['Save', 'Save'],
      ['Upload', 'Upload'],
      ['Done', 'Done'],
    ]);
    await writeCsv(translationsDir, 'es', [
      ['Save', 'Guardar'],
      ['Upload', 'Subir'],
    ]);

    const result = await findCsvIntegrityProblems({ translationsDir });

    expect(result.exitCode).toBe(1);
    expect(result.problems.map(problem => problem.kind)).toEqual(['length-mismatch']);
    expect(result.problems[0].locale).toBe('es');
    expect(result.problems[0].message).toContain('es.csv has 2 keys; en.csv has 3 keys');
  });

  it('reports extra keys when a locale has a key English lacks', async () => {
    const { translationsDir } = await makeFixture();
    await writeCsv(translationsDir, 'en', [
      ['Save', 'Save'],
      ['Upload', 'Upload'],
    ]);
    await writeCsv(translationsDir, 'es', [
      ['Save', 'Guardar'],
      ['Extra', 'Extra'],
    ]);

    const result = await findCsvIntegrityProblems({ translationsDir });

    expect(result.exitCode).toBe(1);
    expect(result.problems.map(problem => problem.kind)).toEqual(['extra-keys']);
    expect(result.problems[0].locale).toBe('es');
    expect(result.problems[0].message).toContain('Extra');
  });

  it('ignores the header row and value differences between locales', async () => {
    const { translationsDir } = await makeFixture();
    await writeCsv(translationsDir, 'en', [['Save', 'Save']]);
    await writeCsv(translationsDir, 'es', [['Save', 'Guardar']]);

    const result = await findCsvIntegrityProblems({ translationsDir });

    expect(result.problems).toEqual([]);
  });
});
