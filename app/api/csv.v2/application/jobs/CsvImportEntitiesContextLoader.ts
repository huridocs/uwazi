import { TemplatesDataSource } from '#api/core/application/contracts/TemplatesDataSource.js';
import { ThesauriDataSource } from '#api/core/application/contracts/ThesauriDataSource.js';
import { Template } from '#api/core/domain/template/Template.js';
import { SelectProperty } from '#api/core/domain/template/select/SelectProperty.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { NonRetryableJobError } from '#api/core/libs/queue/infrastructure/errors.js';
import { CsvHeaderAnalyzer, AnalyzerOptions } from '../services/CsvHeaderAnalyzer.js';
import { CsvHeaderAnalyzerError } from '../services/CsvHeaderAnalyzerError.js';
import { CsvImportsDataSource } from '../contracts/CsvImportsDataSource.js';
import { CsvImportRowsDataSource } from '../contracts/CsvImportRowsDataSource.js';
import { CsvEntitiesImportMapper } from '../services/CsvEntitiesImportMapper.js';
import { ImportContext } from './CsvImportEntitiesTypes.js';

type Deps = {
  csvImportsDS: CsvImportsDataSource;
  rowsDS: CsvImportRowsDataSource;
  templatesDS: TemplatesDataSource;
  thesauriDS: ThesauriDataSource;
  settingsDS: SettingsDataSource;
  mapper: CsvEntitiesImportMapper;
};

const loadThesaurusNames = async (thesauriDS: ThesauriDataSource, template: Template) => {
  const thesaurusIds = new Set(
    template.allProperties
      .filter(
        (property): property is SelectProperty =>
          property.type === 'select' || property.type === 'multiselect'
      )
      .map(property => property.content)
  );
  const entries = await Promise.all(
    [...thesaurusIds].map(async (id): Promise<[string, string]> => {
      const thesaurus = await thesauriDS.getById(id);
      return [id, thesaurus.isError() ? id : thesaurus.getData().name];
    })
  );
  return new Map(entries);
};

const loadCsvImportEntitiesContext = async (
  deps: Deps,
  importId: string
): Promise<ImportContext> => {
  const csvImport = (await deps.csvImportsDS.getById(importId)).getDataOrThrow();
  const template = (await deps.templatesDS.getById(csvImport.templateId)).getDataOrThrow();
  const [
    availableLanguages,
    defaultLanguage,
    settings,
    totalRows,
    firstStagedRows,
    thesaurusIndex,
    relationshipIndex,
    thesaurusNames,
  ] = await Promise.all([
    deps.settingsDS.getLanguageKeys(),
    deps.settingsDS.getDefaultLanguageKey(),
    deps.settingsDS.get(),
    deps.rowsDS.countByImport(importId),
    deps.rowsDS.getByImport(importId, 0, 1),
    deps.mapper.buildAppliedValuesIndex(importId),
    deps.mapper.buildRelationshipValuesIndex(importId),
    loadThesaurusNames(deps.thesauriDS, template),
  ]);
  if (!totalRows || !firstStagedRows.length) {
    throw new NonRetryableJobError(new Error(`No staged rows found for import ${importId}`));
  }

  const [firstStagedRow] = firstStagedRows;
  const analyzerOptions: AnalyzerOptions = {
    availableLanguages,
    defaultLanguage,
  };

  let headerAnalysis;
  try {
    headerAnalysis = CsvHeaderAnalyzer.analyze(firstStagedRow.headers, template, analyzerOptions);
  } catch (error) {
    if (error instanceof CsvHeaderAnalyzerError) {
      throw new NonRetryableJobError(error);
    }
    throw error;
  }

  return {
    csvImport,
    template,
    languages: availableLanguages.map((lang: string): LanguageISO6391 => lang as LanguageISO6391),
    defaultLanguage: defaultLanguage as LanguageISO6391,
    dateFormat: settings?.dateFormat,
    totalRows,
    thesaurusIndex,
    thesaurusNames,
    relationshipIndex,
    sanitizedHeaders: CsvEntitiesImportMapper.sanitizeHeaders(firstStagedRow.headers),
    headerAnalysis,
  };
};

export { loadCsvImportEntitiesContext };
