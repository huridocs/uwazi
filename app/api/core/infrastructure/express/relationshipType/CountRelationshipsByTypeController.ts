import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { IdSchema } from '#api/core/libs/Id.js';
import { RelationTypesQueryServiceFactory } from '#api/relationships/query/factory/RelationTypesQueryServiceFactory.js';

const RequestSchema = z.object({ relationtypeId: IdSchema.optional() }).strict();

/** The count for one relation type when its id is passed, every type's count otherwise. */
type ResponseDto = number | Record<string, number>;

class CountRelationshipsByTypeController extends AbstractController {
  protected async handle(): Promise<void> {
    const { relationtypeId } = RequestSchema.parse(this.request.query);
    const counts = RelationTypesQueryServiceFactory.default();

    const response: ResponseDto = relationtypeId
      ? await counts.countByType({ relationtypeId })
      : await counts.countByTypes();

    this.response.json(response);
  }
}

export { CountRelationshipsByTypeController };
