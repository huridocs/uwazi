/* eslint-disable max-statements */
/* eslint-disable max-lines */
import _ from 'lodash';

import { ObjectId } from 'mongodb';
import templatesAPI from '#api/core/v1_layer/templates/index.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import entities from '#api/entities/entities.js';
import { createError } from '#api/utils/index.js';
import { TransactionManagerFactory } from '#api/core/infrastructure/factories/TransactionManagerFactory.js';
import { RelationshipTypesDataSourceFactory } from '#api/core/infrastructure/factories/RelationshipTypesDataSourceFactory.js';

import { ArrayUtils } from '#api/common.v2/utils/Array.js';
import { RelationshipsV1DataSourceFactory } from '#api/core/infrastructure/factories/RelationshipsV1DataSourceFactory.js';
import { generateNames } from '#api/utils/templateUtils.js';

import { filterRelevantRelationships, groupRelationships } from './groupByRelationships.js';
import { processRelationshipCollection } from './relationshipsHelpers.js';
import { saveEntityBasedReferences as saveEntityBasedReferencesV1Bridge } from './saveEntityBasedReferencesV1Bridge.js';
import {
  updateEntitiesMetadata as updateEntitiesMetadataV1Bridge,
  updateEntitiesMetadataByHub as updateEntitiesMetadataByHubV1Bridge,
} from './updateEntitiesMetadataV1Bridge.js';
import { validateConnectionSchema } from './validateConnectionSchema.js';
import { relationshipsSearch } from './relationshipsSearch.js';
import { ConnectedEntitiesForGrouping } from './ConnectedEntitiesForGrouping.js';
import { ApplicationError } from '#errors';

function excludeRefs(template) {
  delete template.refs;
  return template;
}

class RequiredParameters extends ApplicationError {
  constructor() {
    super({
      code: 'relationships.search.required_parameters',
      template: 'entitySharedId and language are required',
    });
  }
}

// A table of contents can be tens of KB and is repeated on every reference to the same entity;
// connection lists never display it.
const withoutTableOfContents = entity =>
  entity.documents
    ? { ...entity, documents: entity.documents.map(({ toc, ...document }) => document) }
    : entity;

const getRelationshipTypesDS = () =>
  RelationshipTypesDataSourceFactory.default({
    transactionManager: TransactionManagerFactory.mongo(),
  });

const getRelationshipsDS = () => RelationshipsV1DataSourceFactory.default();

const toIdString = value => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && value._bsontype === 'ObjectId') return value.toString();
  if (typeof value === 'object' && value._id !== undefined) return toIdString(value._id);
  return value;
};

const toQuery = query => {
  if (!query) return query;
  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const operators = Object.keys(value).filter(operator => operator.startsWith('$'));
        if (operators.length) {
          const unsupported = operators.filter(operator => operator !== '$in');
          if (unsupported.length) {
            throw new Error(
              `Unsupported query operator${unsupported.length > 1 ? 's' : ''} in relationships.get: ${unsupported.join(', ')}`
            );
          }
          return [key, value.$in.map(toIdString)];
        }
      }
      return [key, toIdString(value)];
    })
  );
};

export default {
  async get(query, select, pagination) {
    return getRelationshipsDS().find(
      toQuery(query),
      pagination?.limit ? { limit: pagination.limit } : undefined
    );
  },

  async getById(id) {
    return getRelationshipsDS().findById(id);
  },

  async getDocumentHubs(entity, file, onlyTextReferences) {
    const entitiesSharedIds = Array.isArray(entity) ? entity : [entity];
    return getRelationshipsDS().getHubConnections(entitiesSharedIds, {
      ...(file ? { file } : {}),
      ...(onlyTextReferences ? { onlyTextReferences } : {}),
    });
  },

  async getByDocument(
    sharedId,
    language,
    unpublished = true,
    file = undefined,
    onlyTextReferences = false,
    unrestricted = true
  ) {
    return this.getDocumentHubs(sharedId, file, onlyTextReferences).then(async _relationships => {
      const connectedEntitiesSharedId = _relationships.map(relationship => relationship.entity);
      const method = unrestricted ? 'getUnrestrictedWithDocuments' : 'get';
      return entities[method]({ sharedId: { $in: connectedEntitiesSharedId }, language }, [
        'template',
        'creationDate',
        'title',
        'sharedId',
        'published',
        'metadata',
        'icon',
      ]).then(_connectedDocuments => {
        const connectedDocuments = _connectedDocuments.reduce((res, doc) => {
          res[doc.sharedId] = withoutTableOfContents(doc);
          return res;
        }, {});

        const relationshipsCollection = processRelationshipCollection({
          relationshipArray: _relationships,
          connectedDocuments,
          sharedId,
          unpublished,
          language,
        });

        return relationshipsCollection;
      });
    });
  },

  async getGroupsByConnection(id, language, options = {}) {
    return Promise.all([
      this.getDocumentHubs(id).then(async connections =>
        processRelationshipCollection({
          relationshipArray: connections,
          connectedDocuments: await ConnectedEntitiesForGrouping.load(connections, language),
          sharedId: id,
          unpublished: true,
          language,
        })
      ),
      templatesAPI.get(),
      getRelationshipTypesDS().getAll(),
    ]).then(([references, templates, relationTypes]) => {
      const relevantReferences = filterRelevantRelationships(
        references,
        id,
        language,
        options.user
      );
      const groupedReferences = groupRelationships(relevantReferences, templates, relationTypes);

      if (options.excludeRefs) {
        groupedReferences.forEach(g => {
          g.templates = g.templates.map(excludeRefs);
        });
      }
      return groupedReferences;
    });
  },

  async getHub(hub) {
    return getRelationshipsDS().find({ hub: toIdString(hub) });
  },

  async countByRelationType(typeId) {
    return getRelationshipsDS().count({ template: toIdString(typeId) });
  },

  async getAllLanguages(sharedId) {
    return getRelationshipsDS().find({ sharedId });
  },

  async bulk(bulkData, language) {
    const saves = await this.save(bulkData.save, language);
    const deletions = await this.delete(
      { _id: { $in: bulkData.delete.map(r => r._id) } },
      language
    );
    return { saves, deletions };
  },

  arrangeRelationshipGroups(_relationships) {
    if (!Array.isArray(_relationships)) return [[_relationships]];

    const [groups, ungrouped] = _.partition(_relationships, relOrGroup =>
      Array.isArray(relOrGroup)
    );

    if (ungrouped.length) groups.push(ungrouped);

    return groups;
  },

  async prepareRelationshipsToSave(_relationships, language) {
    const rels = this.arrangeRelationshipGroups(_relationships);
    const relsFlat = rels.flat();
    await validateConnectionSchema(relsFlat);

    const existingEntities = new Set(
      (
        await entities.get(
          {
            sharedId: { $in: relsFlat.map(r => r.entity) },
            language,
          },
          undefined,
          { withoutDocuments: true }
        )
      ).map(r => r.sharedId)
    );

    const relTypesToSave = new Set(
      relsFlat
        .map(r => (r.template && Object.hasOwn(r.template, '_id') ? r.template._id : r.template))
        .filter(r => r)
    );

    const existingRelationshipTypes = await getRelationshipTypesDS().typesExist(
      Array.from(relTypesToSave).map(id => id.toString())
    );

    if (!existingRelationshipTypes) {
      throw new Error('Some relationship types do not exist');
    }

    const relationships = rels.map(_group => {
      let group = _group.filter(r => existingEntities.has(r.entity));
      if (group.length === 1 && !group[0].hub) {
        throw createError('Single relationships must have a hub');
      }
      if (!(group.every(r => !r.hub) || group.every(r => !!r.hub))) {
        throw createError('In a group, either all relationships must have a hub or none of them.');
      }
      if (group.length && !group[0].hub) {
        const newHub = new ObjectId();
        group = group.map(r => ({ ...r, hub: r.hub || newHub }));
      }
      return group;
    });

    return relationships.flat();
  },

  async appendRelatedEntityData(savedRelationships, language) {
    const relatedEntities = {};
    (
      await entities.get(
        {
          sharedId: { $in: savedRelationships.map(r => r.entity) },
          language,
        },
        {},
        { withoutDocuments: true }
      )
    ).forEach(e => {
      relatedEntities[e.sharedId] = e;
    });

    return savedRelationships.map(r => ({ ...r, entityData: relatedEntities[r.entity] }));
  },

  async save(_relationships, language, updateEntities = true) {
    if (!language) {
      throw createError('Language cant be undefined');
    }

    const relationships = await this.prepareRelationshipsToSave(_relationships, language);

    if (relationships.length === 0) {
      return [];
    }

    const savedRelationships = await getRelationshipsDS().saveMultiple(
      relationships.map(r =>
        r._id
          ? {
              ...r,
              template: r.template && r.template._id !== null ? r.template : null,
            }
          : r
      )
    );

    const result = await this.appendRelatedEntityData(savedRelationships, language);

    if (updateEntities) {
      const touchedHubs = Array.from(new Set(relationships.map(r => r.hub)));
      for (let i = 0; i < touchedHubs.length; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await this.updateEntitiesMetadataByHub(touchedHubs[i], language);
      }
    }
    return result;
  },

  async updateEntitiesMetadataByHub(hubId, language) {
    return updateEntitiesMetadataByHubV1Bridge({
      hubId,
      language,
      getHub: this.getHub.bind(this),
      updateEntitiesMetadata: this.updateEntitiesMetadata.bind(this),
    });
  },

  async updateEntitiesMetadata(entitiesIds, language) {
    return updateEntitiesMetadataV1Bridge({
      entitiesIds,
      language,
      getByDocument: async (entityId, documentLanguage) =>
        this.getByDocument(entityId, documentLanguage),
    });
  },

  async saveEntityBasedReferences(entity, language, _template) {
    return saveEntityBasedReferencesV1Bridge({
      entity,
      language,
      template: _template,
      getTemplateById: templatesAPI.getById,
      saveRelationships: async relationships => this.save(relationships, language, false),
      deleteRelationships: async query => this.delete(query, language, false),
    });
  },

  async search(entitySharedId, query, language, user) {
    if (!entitySharedId || !language) {
      throw new RequiredParameters();
    }

    return relationshipsSearch(entitySharedId, query, language, user);
  },

  async delete(relationQuery, _language, updateMetdata = true) {
    if (!relationQuery) {
      return Promise.reject(createError('Cant delete without a condition'));
    }

    const ds = getRelationshipsDS();
    const query = toQuery(relationQuery);
    const relationsToDelete = await ds.find(query);
    const hubsAffected = [...new Set(relationsToDelete.map(r => r.hub.toString()))];
    const entitiesAffected = await ds.getEntitiesAffectedByHubs(hubsAffected);

    const response = await ds.delete(query);

    if (updateMetdata) {
      const languages = (await SettingsDataSourceFactory.default().readLanguages()) ?? [];
      await ArrayUtils.sequentialFor(languages, async l =>
        this.updateEntitiesMetadata(entitiesAffected, l.key)
      );
    }

    return response;
  },

  async updateMetadataProperties(template, currentTemplate) {
    const rename = {};
    const unset = [];
    template.properties = await generateNames(template.properties);
    template.properties.forEach(property => {
      const currentProperty = currentTemplate.properties.find(p => p.id === property.id);
      if (currentProperty && currentProperty.name !== property.name) {
        rename[`metadata.${currentProperty.name}`] = `metadata.${property.name}`;
      }
    });
    currentTemplate.properties = currentTemplate.properties || [];
    currentTemplate.properties.forEach(property => {
      if (!template.properties.find(p => p.id === property.id)) {
        unset.push(`metadata.${property.name}`);
      }
    });

    if (!Object.keys(rename).length && !unset.length) {
      return Promise.resolve();
    }

    return getRelationshipsDS().updateMany(
      { template: toIdString(template) },
      {
        ...(Object.keys(rename).length ? { rename } : {}),
        ...(unset.length ? { unset } : {}),
      }
    );
  },

  async count(query) {
    return getRelationshipsDS().count(toQuery(query));
  },

  async swapTextReferencesFile(originalFileId, targetFileId) {
    return getRelationshipsDS().updateMany(
      { file: originalFileId },
      { set: { file: targetFileId } }
    );
  },
};
