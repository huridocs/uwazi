import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { TemplatesQueryServiceFactory } from '#api/core/infrastructure/factories/TemplatesQueryServiceFactory.js';
import type { Template } from '#shared/contracts/Template.js';
import { TemplateWireMapper } from './TemplateWireMapper.js';

type ResponseDto = {
  rows: Template[];
};

class GetTemplatesController extends AbstractController {
  protected async handle(): Promise<void> {
    const templates = await TemplatesQueryServiceFactory.default().list();

    const response: ResponseDto = { rows: templates.map(TemplateWireMapper.toWire) };

    this.response.json(response);
  }
}

export { GetTemplatesController };
