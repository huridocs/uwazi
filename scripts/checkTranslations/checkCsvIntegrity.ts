import path from 'node:path';

import { listLocales, loadLocaleCsv } from './translations.js';
import type { TranslationEntry } from './types.js';

type CsvIntegrityOptions = {
  translationsDir: string;
  cwd?: string;
};

type CsvIntegrityProblem = {
  kind: 'length-mismatch' | 'extra-keys';
  locale: string;
  message: string;
};

type CsvIntegrityResult = {
  problems: CsvIntegrityProblem[];
  exitCode: number;
};

const parseCsvIntegrityArgs = (argv: string[]): CsvIntegrityOptions => {
  const options: CsvIntegrityOptions = { translationsDir: 'contents/ui-translations' };
  const consumed = new Set<number>();

  argv.forEach((arg, index, all) => {
    if (consumed.has(index) || arg === '--help' || arg === '-h') {
      return;
    }

    const [flag, inline] = arg.split('=');
    if (flag === '--translations-dir') {
      options.translationsDir = inline ?? all[index + 1];
      if (inline === undefined) {
        consumed.add(index + 1);
      }
      return;
    }

    throw new Error(`Unknown argument: ${arg}`);
  });

  return options;
};

const keysOf = (entries: TranslationEntry[]): string[] => entries.map(entry => entry.key);

const loadLocaleMap = async (
  translationsDir: string,
  locales: string[]
): Promise<Map<string, TranslationEntry[]>> => {
  const byLocale = new Map<string, TranslationEntry[]>();
  await Promise.all(
    locales.map(async locale => {
      byLocale.set(locale, await loadLocaleCsv(translationsDir, locale));
    })
  );
  return byLocale;
};

type LocaleProblemsInput = {
  locale: string;
  entries: TranslationEntry[];
  englishCount: number;
  englishKeys: Set<string>;
};

const localeProblems = ({
  locale,
  entries,
  englishCount,
  englishKeys,
}: LocaleProblemsInput): CsvIntegrityProblem[] => {
  const problems: CsvIntegrityProblem[] = [];

  if (entries.length !== englishCount) {
    problems.push({
      kind: 'length-mismatch',
      locale,
      message: `${locale}.csv has ${entries.length} keys; en.csv has ${englishCount} keys`,
    });
  }

  if (locale === 'en') {
    return problems;
  }

  const extraKeys = keysOf(entries).filter(key => !englishKeys.has(key));
  if (extraKeys.length) {
    problems.push({
      kind: 'extra-keys',
      locale,
      message: `${locale}.csv has keys not present in en.csv: ${extraKeys.join(', ')}`,
    });
  }

  return problems;
};

const findCsvIntegrityProblems = async (
  options: CsvIntegrityOptions
): Promise<CsvIntegrityResult> => {
  const cwd = options.cwd ?? process.cwd();
  const translationsDir = path.resolve(cwd, options.translationsDir);
  const locales = await listLocales(translationsDir);
  const byLocale = await loadLocaleMap(translationsDir, locales);

  const english = byLocale.get('en') ?? [];
  const englishCount = english.length;
  const englishKeys = new Set(keysOf(english));
  const problems = locales.flatMap(locale =>
    localeProblems({
      locale,
      entries: byLocale.get(locale) ?? [],
      englishCount,
      englishKeys,
    })
  );

  return { problems, exitCode: problems.length ? 1 : 0 };
};

const markdownCell = (value: string): string => value.replaceAll('|', '\\|').replaceAll('\n', ' ');

const formatCsvIntegrityReport = (result: CsvIntegrityResult): string => {
  if (!result.problems.length) {
    return '\x1b[32mAll System UI translation CSVs have matching key sets.\x1b[0m\n';
  }

  return [
    `=== csv-integrity (${result.problems.length}) ===`,
    '| Locale | Problem |',
    '| --- | --- |',
    ...result.problems.map(problem => `| ${problem.locale} | ${markdownCell(problem.message)} |`),
    '',
    '',
  ].join('\n');
};

const printCsvIntegrityResult = (
  result: CsvIntegrityResult,
  write: (text: string) => void = text => {
    process.stdout.write(text);
  }
): void => {
  write(formatCsvIntegrityReport(result));
};

const csvIntegrityHelpText = `Usage: yarn check-translations-integrity [--translations-dir <path>]

Checks contents/ui-translations CSVs keep the same key set:
  - every CSV has the same number of keys, and
  - no locale CSV has a key missing from en.csv.

Exit code 1 when any CSV is inconsistent. Run in CI to keep the
System UI translation CSVs in sync; the deploy-time sync does not
fail on these mismatches.
`;

export {
  csvIntegrityHelpText,
  findCsvIntegrityProblems,
  formatCsvIntegrityReport,
  parseCsvIntegrityArgs,
  printCsvIntegrityResult,
};
export type { CsvIntegrityOptions, CsvIntegrityProblem, CsvIntegrityResult };
