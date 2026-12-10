type CsvImportThesaurusValueNotFoundErrorParams = {
  property: string;
  column: string;
  rawValue: string;
};

class CsvImportThesaurusValueNotFoundError extends Error {
  readonly property: string;

  readonly column: string;

  readonly rawValue: string;

  constructor(params: CsvImportThesaurusValueNotFoundErrorParams) {
    super(`"${params.rawValue}" is not a value of the thesaurus used by "${params.property}".`);
    this.name = 'CsvImportThesaurusValueNotFoundError';
    this.property = params.property;
    this.column = params.column;
    this.rawValue = params.rawValue;
  }
}

export { CsvImportThesaurusValueNotFoundError };
export type { CsvImportThesaurusValueNotFoundErrorParams };
