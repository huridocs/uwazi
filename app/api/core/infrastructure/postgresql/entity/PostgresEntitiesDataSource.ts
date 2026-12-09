/* eslint-disable max-lines */
import { Property } from '#api/core/domain/template/Property.js';
import { V1RelationshipProperty } from '#api/core/domain/template/V1RelationshipProperty.js';
import { AccessContext } from '#api/core/domain/entityAccessPolicy/AccessContext.js';
import { Result, ResultType } from '#api/core/libs/Result.js';
import { search } from '#api/search/index.js';
import { Entity } from '#api/core/domain/entity/Entity.js';
import {
  EntityNotFoundError,
  EntityTemplateDoesNotExistError,
} from '#api/core/domain/entity/errors.js';
import { EntitiesDataSource } from '#api/core/application/contracts/EntitiesDataSource.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { PostgresDataSource, PostgresDataSourceDeps } from '../common/PostgresDataSource.js';
import { PostgresTable } from '../common/PostgresTable.js';
import { PostgresPermissionEnforcedTable } from '../common/PostgresPermissionEnforcedTable.js';
import { PostgresResultSet } from '../common/PostgresResultSet.js';
import { PostgresTransactionManager } from '../common/PostgresTransactionManager.js';
import { entitySyncLogging } from '../common/entitySyncLogging.js';
import { TransactionManager } from '#api/core/application/contracts/TransactionManager.js';
import { MongoEntityMapper } from '../../mongodb/entity/MongoEntityMapper.js';
import { TemplatesDAOFactory } from '../../factories/TemplatesDAOFactory.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { EntityRow } from './PostgresEntityRow.js';
import { PostgresEntityMapper } from './PostgresEntityMapper.js';
import { ArrayUtils } from '#api/common.v2/utils/Array.js';

type TemplatesDAO = Awaited<ReturnType<typeof TemplatesDAOFactory.default>>;

/** The elements of a JSONB array; none when the value is not an array. */
const arrayElements = (json: string) =>
  `jsonb_array_elements(CASE WHEN jsonb_typeof(${json}) = 'array' THEN ${json} ELSE '[]'::jsonb END)`;

/**
 * Every value of every metadata property of the current row, as `prop` (key, value) and `item`
 * (one element of the value list). Reference lookups match on these with `= ANY(array)`, which
 * Postgres hashes: the row's metadata is read once and every id is one bind parameter in total.
 * One `metadata @>` per property × id instead tested P × N conditions on every row of the tenant
 * and spent one bind parameter on each, so a large enough lookup could not even be sent.
 */
const METADATA_ITEMS = `jsonb_each(metadata) AS prop CROSS JOIN LATERAL ${arrayElements('prop.value')} AS item`;

type Deps = PostgresDataSourceDeps & {
  transactionManager: TransactionManager;
  templatesDAO: TemplatesDAO;
  settingsDataSource: SettingsDataSource;
  accessContext: AccessContext;
};

export class PostgresEntitiesDataSource
  extends PostgresDataSource<EntityRow>
  implements EntitiesDataSource
{
  private transactionManager: TransactionManager;

  private pgTransactionManager: PostgresTransactionManager;

  private templatesDAO: TemplatesDAO;

  private settingsDataSource: SettingsDataSource;

  private accessContext: AccessContext;

  private permissionTable: PostgresPermissionEnforcedTable<EntityRow>;

  private modifiedSharedIds = new Set<string>();

  private unrestrictedInstance?: EntitiesDataSource;

  constructor(deps: Deps) {
    super('entities', {
      tenantId: deps.tenantId,
      pgTransactionManager: deps.pgTransactionManager,
      accessContext: deps.accessContext,
      sync: { syncNamespace: 'entities' },
    });

    this.transactionManager = deps.transactionManager;
    this.pgTransactionManager = deps.pgTransactionManager;
    this.templatesDAO = deps.templatesDAO;
    this.settingsDataSource = deps.settingsDataSource;
    this.accessContext = deps.accessContext;

    this.permissionTable = PostgresPermissionEnforcedTable.for<EntityRow>({
      tableName: 'entities',
      tenantId: deps.tenantId,
      transactionManager: deps.pgTransactionManager,
      accessContext: deps.accessContext,
      ...entitySyncLogging({
        transactionManager: deps.pgTransactionManager,
        tenantId: deps.tenantId,
        accessContext: deps.accessContext,
      }),
    });
  }

  private readonly reindexModified = async () => {
    if (!this.modifiedSharedIds.size) return;
    const sharedIds = Array.from(this.modifiedSharedIds);
    this.modifiedSharedIds.clear();
    await search.indexEntities({ sharedId: { $in: sharedIds } });
  };

  private markModified(sharedIds: string[]) {
    sharedIds.forEach(id => this.modifiedSharedIds.add(id));
    this.transactionManager.onCommitted(this.reindexModified);
  }

  protected override get table(): PostgresTable<EntityRow> {
    return this.permissionTable;
  }

  unrestricted(): EntitiesDataSource {
    if (!this.unrestrictedInstance) {
      this.unrestrictedInstance = new PostgresEntitiesDataSource({
        tenantId: this.permissionTable.tenantId,
        transactionManager: this.transactionManager,
        pgTransactionManager: this.pgTransactionManager,
        templatesDAO: this.templatesDAO,
        settingsDataSource: this.settingsDataSource,
        accessContext: AccessContext.system(),
      });
    }
    return this.unrestrictedInstance;
  }

  private toUpdateRow(row: EntityRow): Record<string, unknown> {
    const { published, permissions, generatedToc, user, ...content } = row;
    const update: Record<string, unknown> = { ...content };
    if (row.generatedToc !== null) update.generatedToc = generatedToc;
    if (row.user !== null) update.user = user;
    return update;
  }

  async getById(id: string): Promise<ResultType<Entity, EntityNotFoundError>> {
    const [entity] = await (await this.getByQuery({ sharedId: id })).all();

    if (!entity) {
      return Result.fail(new EntityNotFoundError(id));
    }

    return Result.ok(entity);
  }

  async existsByIdAndTemplateId(id: string, templateId: string): Promise<boolean> {
    const row = await this.table
      .where({ sharedId: id, template: templateId })
      .select(['_id'])
      .first();
    return Boolean(row);
  }

  async update(entities: Entity | Entity[]): Promise<void> {
    return this.bulkUpdate(ArrayUtils.asArray(entities));
  }

  private async bulkUpdate(entities: Entity[]): Promise<void> {
    const allRows = entities.flatMap(entity => PostgresEntityMapper.toDBO(entity));
    if (allRows.length === 0) return;

    const storedIds = await this.insertNewTranslations(entities);

    await this.table.bulkUpdate(
      allRows.map(row =>
        this.toUpdateRow({
          ...row,
          _id: storedIds.get(`${row.sharedId}:${row.language}`) ?? row._id,
        })
      )
    );

    this.markModified(entities.map(entity => entity.sharedId));
  }

  /**
   * Inserts the rows of translations added since the entity was loaded, with the entity's access
   * fields. Returns the stored row id of each, which differs when the language clone job created
   * the row meanwhile.
   */
  private async insertNewTranslations(entities: Entity[]) {
    const withNewLanguages = entities.filter(entity => entity.newLanguages.length > 0);
    if (withNewLanguages.length === 0) return new Map<string, string>();

    const sharedIds = withNewLanguages.map(entity => entity.sharedId);
    const accessRows = await this.table
      .whereIn('sharedId', sharedIds)
      .select(['sharedId', 'published', 'permissions'])
      .all();
    const accessBySharedId = new Map(
      accessRows.map(({ sharedId, published, permissions }) => [
        sharedId,
        { published, permissions },
      ])
    );

    const newRows = withNewLanguages.flatMap(entity =>
      PostgresEntityMapper.toDBO(entity)
        .filter(row => entity.newLanguages.includes(row.language as LanguageISO6391))
        .map(row => ({ ...row, ...accessBySharedId.get(entity.sharedId) }))
    );
    await this.table.upsert(newRows, {
      columns: ['tenant_id', 'sharedId', 'language'],
      ignore: true,
    });

    const stored = await this.table
      .whereIn('sharedId', sharedIds)
      .select(['_id', 'sharedId', 'language'])
      .all();
    return new Map(stored.map(row => [`${row.sharedId}:${row.language}`, row._id]));
  }

  async getSharedIdsUsingThesaurus(thesaurusId: string, valueIds: string[]) {
    if (valueIds.length === 0) {
      return [];
    }

    const defaultLanguage = await this.settingsDataSource.getDefaultLanguageKey();
    const { selectPropertyNames, inheritedPropertyNames } =
      await this.templatesDAO.findPropertyNamesUsingThesaurus(thesaurusId);

    if (selectPropertyNames.length === 0 && inheritedPropertyNames.length === 0) {
      return [];
    }

    const rows = await this.table
      .where({ language: defaultLanguage })
      .whereRaw(
        `EXISTS (
          SELECT 1 FROM ${METADATA_ITEMS}
          WHERE (prop.key = ANY(?::text[]) AND item->>'value' = ANY(?::text[]))
             OR (prop.key = ANY(?::text[]) AND EXISTS (
                  SELECT 1 FROM ${arrayElements("item->'inheritedValue'")} AS inherited
                  WHERE inherited->>'value' = ANY(?::text[])
                ))
        )`,
        [selectPropertyNames, valueIds, inheritedPropertyNames, valueIds]
      )
      .select(['sharedId'])
      .all();

    return rows.map(r => r.sharedId);
  }

  async getSharedIdsReferencing(sharedIds: string[]) {
    if (sharedIds.length === 0) {
      return [];
    }

    const defaultLanguage = await this.settingsDataSource.getDefaultLanguageKey();
    const relationshipPropertyNames = await this.templatesDAO.findRelationshipPropertyNames();

    return this.findSharedIdsByRelationshipValues({
      defaultLanguage,
      relationshipPropertyNames,
      sharedIds,
    });
  }

  async getSharedIdsInheritingRelationshipFrom(sharedIds: string[]) {
    if (sharedIds.length === 0) {
      return [];
    }

    const defaultLanguage = await this.settingsDataSource.getDefaultLanguageKey();
    const relationshipPropertyNames =
      await this.templatesDAO.findRelationshipPropertyNamesInheritingRelationship();

    return this.findSharedIdsByRelationshipValues({
      defaultLanguage,
      relationshipPropertyNames,
      sharedIds,
    });
  }

  private async findSharedIdsByRelationshipValues({
    defaultLanguage,
    relationshipPropertyNames,
    sharedIds,
  }: {
    defaultLanguage: string;
    relationshipPropertyNames: string[];
    sharedIds: string[];
  }) {
    if (relationshipPropertyNames.length === 0) {
      return [];
    }

    const rows = await this.table
      .where({ language: defaultLanguage })
      .whereRaw(
        `EXISTS (
          SELECT 1 FROM ${METADATA_ITEMS}
          WHERE prop.key = ANY(?::text[]) AND item->>'value' = ANY(?::text[])
        )`,
        [relationshipPropertyNames, sharedIds]
      )
      .select(['sharedId'])
      .all();

    return rows.map(r => r.sharedId);
  }

  async getSharedIdsByTemplateAndTitles(templateId: string, titles: string[]) {
    if (!titles.length) {
      return [];
    }

    const rows = await this.table
      .where({ template: templateId })
      .whereIn('title', titles)
      .select(['title', 'sharedId'])
      .orderBy('_id')
      .all();

    return rows.map(r => ({ title: r.title, sharedId: r.sharedId }));
  }

  async getSharedIdsByTitles(titles: string[]) {
    if (!titles.length) {
      return [];
    }

    const rows = await this.table
      .whereIn('title', titles)
      .select(['title', 'sharedId', 'template'])
      .orderBy('_id')
      .all();

    return rows.map(r => ({ title: r.title, sharedId: r.sharedId, templateId: r.template }));
  }

  async deleteReferencesToSharedIds(deletedSharedIds: string[]): Promise<void> {
    if (deletedSharedIds.length === 0) return;

    const propertyNames = await this.templatesDAO.getReferencePropertyNames();
    if (propertyNames.length === 0) return;

    const defaultLanguage = await this.settingsDataSource.getDefaultLanguageKey();
    // Expands each entity's reference values once and hash-joins them against the deleted ids.
    // One `metadata @>` per property × id instead made Postgres test thousands of conditions on
    // every row of the tenant.
    const rows = await this.table
      .where({ language: defaultLanguage })
      .whereRaw(
        `"sharedId" IN (
          SELECT e."sharedId" FROM ?? e
          CROSS JOIN LATERAL jsonb_each(e.metadata) AS prop
          CROSS JOIN LATERAL jsonb_array_elements(
            CASE WHEN jsonb_typeof(prop.value) = 'array' THEN prop.value ELSE '[]'::jsonb END
          ) AS item
          JOIN unnest(?::text[]) AS deleted(id) ON deleted.id = item->>'value'
          WHERE e.language = ? AND prop.key = ANY(?::text[])
        )`,
        [this.table.tableName, deletedSharedIds, defaultLanguage, propertyNames]
      )
      .select(['sharedId'])
      .all();
    const affectedSharedIds = rows.map(r => r.sharedId);
    if (affectedSharedIds.length === 0) return;

    this.markModified(affectedSharedIds);

    await this.updateAndRecord(
      `UPDATE ?? SET metadata = COALESCE(
        (SELECT jsonb_object_agg(prop.key, COALESCE(
          (SELECT jsonb_agg(item) FROM jsonb_array_elements(prop.value) AS item
           WHERE NOT (item->>'value' = ANY(?::text[]))),
          '[]'::jsonb
        )) FROM jsonb_each(metadata) AS prop),
        '{}'::jsonb
      ) WHERE "sharedId" = ANY(?::text[]) RETURNING "_id"`,
      [this.table.tableName, deletedSharedIds, affectedSharedIds]
    );
  }

  async bulkDelete(sharedIds: string[]): Promise<void> {
    await this.table.whereIn('sharedId', sharedIds).delete();
    await search.bulkDeleteBySharedId(sharedIds);
  }

  async getAllBySharedId(sharedIds: string[]): Promise<ResultType<Entity[], Error>> {
    const entities = await (await this.getByQuery({ sharedId: sharedIds })).all();

    if (!entities.length) {
      return Result.fail(new Error(`Entities with sharedIds ${sharedIds.join(', ')} not found`));
    }

    return Result.ok(entities);
  }

  async touchEntitiesBySharedIds(sharedIds: string[]): Promise<void> {
    await this.table.whereIn('sharedId', sharedIds).update({ editDate: Date.now() });
    this.markModified(sharedIds);
  }

  async deleteMetadataProperties(propertyNames: string[], sharedIds: string[]): Promise<void> {
    if (!propertyNames.length || !sharedIds.length) return;

    await this.updateAndRecord(
      'UPDATE ?? SET metadata = metadata - ?::text[] WHERE "sharedId" = ANY(?::text[]) RETURNING "_id"',
      [this.table.tableName, propertyNames, sharedIds]
    );
    this.markModified(sharedIds);
  }

  async renameMetadataProperties(
    propertyNames: { [oldName: string]: string },
    sharedIds: string[]
  ): Promise<void> {
    const entries = Object.entries(propertyNames);
    if (!entries.length || !sharedIds.length) return;

    const oldNames = entries.map(([oldName]) => oldName);
    const buildPairs = entries.map(() => '?::text, metadata->?').join(', ');

    const bindings: unknown[] = [this.table.tableName, oldNames];
    entries.forEach(([oldName, newName]) => {
      bindings.push(newName, oldName);
    });
    bindings.push(sharedIds);

    await this.updateAndRecord(
      `UPDATE ?? SET metadata = (metadata - ?::text[]) || jsonb_build_object(${buildPairs}) WHERE "sharedId" = ANY(?::text[]) RETURNING "_id"`,
      bindings
    );
    this.markModified(sharedIds);
  }

  async bulkUpdateDeprecated(entitiesToSave: Entity[], properties: Property[] = []) {
    const rows: { sharedId: string; language: string; patch: Record<string, unknown> }[] = [];

    entitiesToSave.forEach(entity =>
      entity.translationsList.forEach(([language, translation]) => {
        const patch: Record<string, unknown> = {};
        properties.forEach(property => {
          const { value } = translation.getValue(property.name);
          if (value) {
            patch[property.name] = value;
          }
        });
        if (Object.keys(patch).length > 0) {
          rows.push({ sharedId: entity.sharedId, language, patch });
        }
      })
    );

    if (rows.length === 0) {
      return;
    }

    const placeholders = rows.map(() => '(?, ?, ?::jsonb)').join(', ');
    const bindings = [this.table.tableName];
    rows.forEach(row => {
      bindings.push(row.sharedId, row.language, JSON.stringify(row.patch));
    });

    await this.updateAndRecord(
      `UPDATE ?? AS t SET metadata = t.metadata || v.patch
       FROM (VALUES ${placeholders}) AS v("sharedId", "language", patch)
       WHERE t."sharedId" = v."sharedId" AND t."language" = v."language"
       RETURNING t."_id"`,
      bindings
    );

    const sharedIds = entitiesToSave.map(e => e.sharedId);
    this.markModified(sharedIds);
  }

  async countByTemplateId(templateId: string): Promise<number> {
    const rows = await this.table.distinct(['sharedId']).where({ template: templateId }).all();
    return rows.length;
  }

  async getSharedIdsByTemplateId(templateId: string) {
    return new PostgresResultSet(
      this.table.distinct(['sharedId']).where({ template: templateId }).stream(),
      r => r.sharedId
    );
  }

  async getEntitiesByTemplateId(templateId: string) {
    return this.getByQuery({ template: templateId });
  }

  async getEntitiesBySharedIds(sharedIds: string[]) {
    return this.getByQuery({ sharedId: sharedIds });
  }

  async getEntitiesByRelatedProperties(
    entities: Entity[],
    properties: V1RelationshipProperty[]
  ): Promise<PostgresResultSet<EntityRow[], Entity>> {
    const relatedEntitiesSharedIds = entities
      .map(e => properties.map(prop => e.getValue(prop.name, e.languages[0]).value).flat())
      .flat()
      .map(metadataValue => metadataValue.value)
      .filter((v): v is string => typeof v === 'string');

    return this.getEntitiesBySharedIds(relatedEntitiesSharedIds);
  }

  private async *groupBySharedId(rows: AsyncGenerator<EntityRow>): AsyncGenerator<EntityRow[]> {
    let currentSharedId: string | undefined;
    let group: EntityRow[] = [];
    for await (const row of rows) {
      if (currentSharedId !== undefined && row.sharedId !== currentSharedId) {
        yield group;
        group = [];
      }
      currentSharedId = row.sharedId;
      group.push(row);
    }
    if (group.length > 0) yield group;
  }

  private async getByQuery(filters: { sharedId?: string | string[]; template?: string }) {
    let q = this.table;
    if (filters.sharedId !== undefined) {
      q = Array.isArray(filters.sharedId)
        ? q.whereIn('sharedId', filters.sharedId)
        : q.where({ sharedId: filters.sharedId });
    }
    if (filters.template !== undefined) {
      q = q.where({ template: filters.template });
    }

    const templateRows = await q.distinct(['template']).all();
    const templateIdStrings = templateRows.map(r => r.template);
    const templateDBOs = await this.templatesDAO.get(templateIdStrings);
    const templateMap = new Map(templateDBOs.map(t => [t._id.toString(), t]));
    const missingTemplateIds = templateIdStrings.filter(id => !templateMap.has(id));
    if (missingTemplateIds.length > 0) {
      throw new EntityTemplateDoesNotExistError(missingTemplateIds);
    }

    const iterator = this.groupBySharedId(q.orderBy('sharedId').stream());
    return new PostgresResultSet(iterator, group => {
      const templateId = group[0].template;
      const templateDBO = templateMap.get(templateId)!;
      return MongoEntityMapper.toDomain(group.map(PostgresEntityMapper.toEntityDBO), templateDBO);
    });
  }

  async create(entity: Entity): Promise<void> {
    const rows = PostgresEntityMapper.toDBO(entity);

    await this.table.insert(rows);

    this.markModified([entity.sharedId]);
  }

  async bulkInsert(entities: Entity[]): Promise<void> {
    if (entities.length === 0) {
      return;
    }

    const allRows = entities.flatMap(entity => PostgresEntityMapper.toDBO(entity));

    await this.table.insert(allRows);

    this.markModified(entities.map(entity => entity.sharedId));
  }

  private async updateAndRecord(sql: string, bindings?: readonly unknown[]): Promise<void> {
    const result = await this.table.raw<{ rows: { _id: string }[] }>(sql, bindings);
    await this.table.recordSync(result.rows.map(row => row._id));
  }
}
