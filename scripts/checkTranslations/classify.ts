import type { ExtractedUsage, Finding, FindingKind, Severity, TranslationEntry } from './types.js';
import { normalizeKey } from './heuristics.js';

const USAGE_TO_FINDING: Record<
  ExtractedUsage['kind'],
  { kind: FindingKind; severity: Severity } | undefined
> = {
  't-call': undefined,
  'translate-jsx': undefined,
  'error-template': undefined,
  'error-template-without-code': { kind: 'error-without-code', severity: 'error' },
  'jsx-text': { kind: 'unwrapped-jsx-text', severity: 'error' },
  attribute: { kind: 'untranslated-attribute', severity: 'warning' },
  'component-prop': { kind: 'untranslated-label', severity: 'warning' },
  'option-label': { kind: 'untranslated-label', severity: 'warning' },
  notify: { kind: 'untranslated-notify', severity: 'warning' },
  composed: { kind: 'composed-string', severity: 'warning' },
};

const englishByKey = (translations: TranslationEntry[]): Map<string, string> =>
  new Map(translations.map(entry => [normalizeKey(entry.key), normalizeKey(entry.value)]));

/** An error is looked up by its code only: the row keyed by its English text is not its row. */
const usedKeysFrom = (usages: ExtractedUsage[]): Set<string> => {
  const used = new Set<string>();
  usages.forEach(item => {
    used.add(normalizeKey(item.key));
    if (item.kind !== 'error-template') {
      used.add(normalizeKey(item.text));
    }
  });
  return used;
};

const unusedFindings = (usages: ExtractedUsage[], translations: TranslationEntry[]): Finding[] => {
  const usedKeys = usedKeysFrom(usages);
  const seenUnused = new Set<string>();
  return translations.flatMap(entry => {
    const key = normalizeKey(entry.key);
    if (usedKeys.has(key) || seenUnused.has(key)) {
      return [];
    }
    seenUnused.add(key);
    return [
      {
        kind: 'unused-key' as const,
        severity: 'warning' as const,
        file: '',
        text: entry.value,
        key: entry.key,
        fixable: false,
        reason: 'Present in CSV but never looked up and never found as UI copy',
      },
    ];
  });
};

const findingAt = (item: ExtractedUsage) => ({
  file: item.file,
  text: item.text,
  key: item.key,
  loc: item.loc,
});

const errorTextMismatch = (item: ExtractedUsage, english: string): Finding[] =>
  item.kind === 'error-template' && english !== normalizeKey(item.text)
    ? [
        {
          ...findingAt(item),
          kind: 'error-text-mismatch',
          severity: 'error',
          fixable: false,
          reason: `The English text of this code in the CSV is "${english}", not its template`,
        },
      ]
    : [];

const classifyTranslated = (item: ExtractedUsage, csvEnglish: Map<string, string>): Finding[] => {
  const english = csvEnglish.get(normalizeKey(item.key));
  if (english !== undefined) {
    return errorTextMismatch(item, english);
  }
  return [
    {
      ...findingAt(item),
      kind: 'missing-key',
      severity: 'error',
      fixable: true,
      reason: 'Looked up via t()/Translate, or the code of an error, but missing from locale CSV',
      ...(item.kind === 'error-template' ? { english: item.text } : {}),
    },
  ];
};

/** A code is one text: the first template seen for it wins, any other one is reported. */
const codeConflicts = (usages: ExtractedUsage[]): Finding[] => {
  const firstText = new Map<string, string>();
  return usages
    .filter(item => item.kind === 'error-template')
    .flatMap(item => {
      const text = normalizeKey(item.text);
      const first = firstText.get(item.key);
      if (first === undefined) {
        firstText.set(item.key, text);
        return [];
      }
      return first === text
        ? []
        : [
            {
              ...findingAt(item),
              kind: 'error-code-conflict' as const,
              severity: 'error' as const,
              fixable: false,
              reason: `The code is already the key of "${first}"; give this text its own code`,
            },
          ];
    });
};

const classifyUntranslated = (item: ExtractedUsage, seen: Set<string>): Finding[] => {
  const mapping = USAGE_TO_FINDING[item.kind];
  if (!mapping) {
    return [];
  }
  const dedupeKey = `${item.kind}:${item.file}:${item.loc.start}:${item.key}`;
  if (seen.has(dedupeKey)) {
    return [];
  }
  seen.add(dedupeKey);
  return [
    {
      kind: mapping.kind,
      severity: mapping.severity,
      file: item.file,
      text: item.text,
      key: item.key,
      loc: item.loc,
      fixable: item.fixable,
      attrName: item.attrName,
    },
  ];
};

const classifyUsages = (
  usages: ExtractedUsage[],
  translations: TranslationEntry[],
  options: { includeUnused?: boolean } = {}
): Finding[] => {
  const csvEnglish = englishByKey(translations);
  const seenUntranslated = new Set<string>();
  const findings = [
    ...usages.flatMap(item =>
      item.translated
        ? classifyTranslated(item, csvEnglish)
        : classifyUntranslated(item, seenUntranslated)
    ),
    ...codeConflicts(usages),
  ];
  if (options.includeUnused) {
    return [...findings, ...unusedFindings(usages, translations)];
  }
  return findings;
};

export { classifyUsages };
