import { ObjectId } from 'mongodb';
import type { TemplatesQueryService } from '#api/core/application/contracts/TemplatesQueryService.js';
import type {
  TemplatePropertyView,
  TemplateView,
} from '#api/core/application/contracts/TemplateReadModels.js';
import type { PropertySchema } from '#shared/types/commonTypes.js';
import type { TemplateDBO } from './DBOs/TemplateDBO.js';
import type { MongoTemplatesDAO } from './MongoTemplatesDAO.js';

type Deps = {
  dao: MongoTemplatesDAO;
};

const OBJECT_ID = /^[0-9a-f]{24}$/i;

class MongoTemplatesQueryService implements TemplatesQueryService {
  private dao: MongoTemplatesDAO;

  constructor(deps: Deps) {
    this.dao = deps.dao;
  }

  async list(): Promise<TemplateView[]> {
    const templates = await this.dao.get();
    return templates.map(template => MongoTemplatesQueryService.toView(template));
  }

  async findById(id: string): Promise<TemplateView | undefined> {
    if (!OBJECT_ID.test(id)) return undefined;

    const [template] = await this.dao.get([id]);
    return template ? MongoTemplatesQueryService.toView(template) : undefined;
  }

  async countByThesaurus(thesaurusId: string): Promise<number> {
    return this.dao.countByThesauri(thesaurusId);
  }

  private static toView(template: TemplateDBO): TemplateView {
    return {
      _id: template._id.toString(),
      name: template.name,
      ...(template.color ? { color: template.color } : {}),
      default: template.default ?? false,
      ...(template.entityViewPage ? { entityViewPage: template.entityViewPage } : {}),
      ...(template.synced !== undefined ? { synced: template.synced } : {}),
      ...(template.processing ? { processing: template.processing } : {}),
      commonProperties: (template.commonProperties ?? []).map(
        MongoTemplatesQueryService.toPropertyView
      ),
      properties: (template.properties ?? []).map(MongoTemplatesQueryService.toPropertyView),
    };
  }

  private static toPropertyView(property: PropertySchema): TemplatePropertyView {
    const { _id, ...rest } = property;
    return _id === undefined
      ? rest
      : { ...rest, _id: _id instanceof ObjectId ? _id.toString() : _id };
  }
}

export { MongoTemplatesQueryService };
