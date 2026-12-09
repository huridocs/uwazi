import type { TemplatesQueryService } from '#api/core/application/contracts/TemplatesQueryService.js';
import type {
  TemplatePropertyView,
  TemplateView,
} from '#api/core/application/contracts/TemplateReadModels.js';
import type { PropertySchema } from '#shared/types/commonTypes.js';
import type { PostgresTemplatesDAO } from './PostgresTemplatesDAO.js';
import type { TemplateRow } from './PostgresTemplateMapper.js';

type Deps = {
  dao: PostgresTemplatesDAO;
};

class PostgresTemplatesQueryService implements TemplatesQueryService {
  private dao: PostgresTemplatesDAO;

  constructor(deps: Deps) {
    this.dao = deps.dao;
  }

  async list(): Promise<TemplateView[]> {
    const rows = await this.dao.get();
    return rows.map(row => PostgresTemplatesQueryService.toView(row));
  }

  async findById(id: string): Promise<TemplateView | undefined> {
    const [row] = await this.dao.get([id]);
    return row ? PostgresTemplatesQueryService.toView(row) : undefined;
  }

  async countByThesaurus(thesaurusId: string): Promise<number> {
    return this.dao.countByThesauri(thesaurusId);
  }

  private static toView(row: TemplateRow): TemplateView {
    return {
      _id: row._id,
      name: row.name,
      ...(row.color ? { color: row.color } : {}),
      default: row.default ?? false,
      ...(row.entityViewPage ? { entityViewPage: row.entityViewPage } : {}),
      ...(row.processing ? { processing: row.processing } : {}),
      commonProperties: (row.commonProperties ?? []).map(
        PostgresTemplatesQueryService.toPropertyView
      ),
      properties: (row.properties ?? []).map(PostgresTemplatesQueryService.toPropertyView),
    };
  }

  private static toPropertyView(property: PropertySchema): TemplatePropertyView {
    const { _id, ...rest } = property;
    return _id === undefined ? rest : { ...rest, _id: _id.toString() };
  }
}

export { PostgresTemplatesQueryService };
