import { CountRelationshipsByTypeController } from '#api/core/infrastructure/express/relationshipType/CountRelationshipsByTypeController.js';
import { GetRelationshipTypesController } from '#api/core/infrastructure/express/relationshipType/GetRelationshipTypesController.js';

import type {
  RelationshipCountsByTypeResponse,
  RelationshipTypesResponse,
} from '../../application/contracts/RelationshipTypes.js';
import type { ControllerInvoker } from '../ControllerInvoker.js';

class RelationshipTypesClient {
  constructor(private readonly invoker: ControllerInvoker) {}

  async getAll() {
    return this.invoker.invoke<RelationshipTypesResponse>(GetRelationshipTypesController);
  }

  async countByTypes() {
    return this.invoker.invoke<RelationshipCountsByTypeResponse>(
      CountRelationshipsByTypeController
    );
  }
}

export { RelationshipTypesClient };
