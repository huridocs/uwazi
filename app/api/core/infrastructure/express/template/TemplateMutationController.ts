import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { TemplateFacade } from '../../facades/TemplateFacade.js';
import { TemplateDBO } from '../../mongodb/template/DBOs/TemplateDBO.js';
import { MapErrors } from '../decorators/MapErrors.js';
import { TemplateMappingConflict } from './TemplateMappingConflict.js';

type TemplateMutationResponseDTO = TemplateDBO;

class TemplateMutationController extends AbstractController {
  @MapErrors([[TemplateMappingConflict, 409]])
  protected async handle(): Promise<void> {
    try {
      let response: TemplateMutationResponseDTO;

      if (!this.request.body?._id) {
        response = await TemplateFacade.create(this.request.body);
      } else {
        response = await TemplateFacade.update(this.request.body, this.language);
      }

      this.request.sockets.emitToCurrentTenant('templateChange', response);
      this.response.json(response);
    } catch (error) {
      if (error.meta?.body?.error?.reason?.match(/mapp(?:ing|er)/)) {
        throw new TemplateMappingConflict(error);
      }

      throw error;
    }
  }
}

export { TemplateMutationController };
