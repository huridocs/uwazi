import { TemplatesDataSource } from '#api/core/application/contracts/TemplatesDataSource.js';
import { IdGenerator } from '#api/core/application/contracts/IdGenerator.js';
import { TransactionManager } from '#api/core/application/contracts/TransactionManager.js';
import { UseCase } from '#api/core/libs/UseCase.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { RelationshipTypesDataSource } from '#api/core/application/contracts/RelationshipTypesDataSource.js';
import { CreateParagraphExtractionEntityStatusesJob } from '../jobs/CreateParagraphExtractionEntityStatusesJob.js';

import { PXExtractor } from '../domain/PXExtractor.js';
import { PXExtractorsDataSource } from '../domain/PXExtractorDataSource.js';
import { PXValidationError } from '../domain/PXValidationError.js';

type Input = {
  targetTemplateId: string;
  sourceTemplateId: string;
  paragraphPropertyId: string;
  paragraphNumberPropertyId: string;
  sourceRelationshipTypeId: string;
  targetRelationshipTypeId: string;
};

type Output = PXExtractor;

type Dependencies = {
  templatesDS: TemplatesDataSource;
  extractorDS: PXExtractorsDataSource;
  idGenerator: IdGenerator;
  transactionManager: TransactionManager;
  relationshipTypeDS: Pick<RelationshipTypesDataSource, 'getById'>;
  dispatcher: JobsDispatcher;
};

class PXCreateExtractor implements UseCase<Input, Output> {
  constructor(private dependencies: Dependencies) {}

  private async getInitialData(input: Input) {
    const [targetTemplate, sourceTemplate, sourceRelationshipType, targetRelationshipType] =
      await Promise.all([
        this.dependencies.templatesDS.getById(input.targetTemplateId),
        this.dependencies.templatesDS.getById(input.sourceTemplateId),
        this.dependencies.relationshipTypeDS.getById(input.sourceRelationshipTypeId),
        this.dependencies.relationshipTypeDS.getById(input.targetRelationshipTypeId),
      ]);

    if (!sourceRelationshipType) {
      throw PXValidationError.sourceRelationshipTypeNotFound();
    }

    if (!targetRelationshipType) {
      throw PXValidationError.targetRelationshipTypeNotFound();
    }

    if (targetTemplate.isError()) {
      throw PXValidationError.targetTemplateNotFound(input.targetTemplateId);
    }

    if (sourceTemplate.isError()) {
      throw PXValidationError.sourceTemplateNotFound(input.sourceTemplateId);
    }

    return {
      targetTemplate: targetTemplate.getData(),
      sourceTemplate: sourceTemplate.getData(),
      sourceRelationshipTypeId: sourceRelationshipType.id,
      targetRelationshipTypeId: targetRelationshipType.id,
    };
  }

  async execute(input: Input): Promise<Output> {
    const { sourceTemplate, targetTemplate, sourceRelationshipTypeId, targetRelationshipTypeId } =
      await this.getInitialData(input);

    const extractorWithSameSourceTemplateExists = await this.dependencies.extractorDS.exists({
      sourceTemplateId: input.sourceTemplateId,
    });

    if (sourceRelationshipTypeId === targetRelationshipTypeId) {
      throw PXValidationError.sameRelationshipTypes(sourceRelationshipTypeId);
    }

    if (extractorWithSameSourceTemplateExists) {
      throw PXValidationError.extractorAlreadyExists(input.sourceTemplateId);
    }

    const extractor = new PXExtractor({
      id: this.dependencies.idGenerator.generate(),
      targetTemplate,
      sourceTemplate,
      paragraphNumberPropertyId: input.paragraphNumberPropertyId,
      paragraphPropertyId: input.paragraphPropertyId,
      sourceRelationshipTypeId,
      targetRelationshipTypeId,
    });

    await this.dependencies.transactionManager.run(async () => {
      await this.dependencies.extractorDS.create(extractor);

      await this.dependencies.dispatcher.dispatch(CreateParagraphExtractionEntityStatusesJob, {
        extractorId: extractor.id,
        sourceTemplateId: extractor.sourceTemplate.id,
      });
    });

    return extractor;
  }
}

export { PXCreateExtractor };

export type { Input };
