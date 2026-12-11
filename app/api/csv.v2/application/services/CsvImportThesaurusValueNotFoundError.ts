import { ThesauriValuesCreation } from '../../domain/CsvImport.js';

type CsvImportThesaurusValueNotFoundErrorParams = {
  property: string;
  propertyLabel: string;
  thesaurusName: string;
  column: string;
  rawValue: string;
  thesauriValuesCreation: ThesauriValuesCreation;
};

const EDITORS_CANNOT_ADD_VALUES =
  "Editors can't add new thesaurus values: check the spelling, or ask an admin to add it.";

const buildMessage = (params: CsvImportThesaurusValueNotFoundErrorParams) => {
  const notFound = `"${params.rawValue}" is not a value of the thesaurus "${params.thesaurusName}" used by "${params.propertyLabel}".`;
  return params.thesauriValuesCreation === ThesauriValuesCreation.Rejected
    ? `${notFound} ${EDITORS_CANNOT_ADD_VALUES}`
    : notFound;
};

class CsvImportThesaurusValueNotFoundError extends Error {
  readonly property: string;

  readonly propertyLabel: string;

  readonly thesaurusName: string;

  readonly column: string;

  readonly rawValue: string;

  readonly thesauriValuesCreation: ThesauriValuesCreation;

  constructor(params: CsvImportThesaurusValueNotFoundErrorParams) {
    super(buildMessage(params));
    this.name = 'CsvImportThesaurusValueNotFoundError';
    this.property = params.property;
    this.propertyLabel = params.propertyLabel;
    this.thesaurusName = params.thesaurusName;
    this.column = params.column;
    this.rawValue = params.rawValue;
    this.thesauriValuesCreation = params.thesauriValuesCreation;
  }
}

export { CsvImportThesaurusValueNotFoundError };
export type { CsvImportThesaurusValueNotFoundErrorParams };
