import type { TemplateView } from '#api/core/application/contracts/TemplateReadModels.js';
import type { Template } from '#shared/contracts/Template.js';

/** The read model onto the wire contract of the template read routes. */
class TemplateWireMapper {
  static toWire(view: TemplateView): Template {
    return { ...view };
  }
}

export { TemplateWireMapper };
