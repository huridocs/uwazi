/* eslint-disable max-lines */
import stringify from 'fast-json-stable-stringify';
import { RelationsV1Collection } from '#api/relationships/RelationsV1Collection.js';
import { Template } from '#api/core/domain/template/Template.js';
import { V1RelationshipProperty } from '#api/core/domain/template/V1RelationshipProperty.js';
import { IndexTypes } from '#shared/data_utils/objectIndex.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { SharedId } from '#api/core/domain/entity/SharedId.js';
import {
  PropertyAssignment,
  PropertyValue,
  RelationshipEntry,
  SelectionEntry,
  TextPropertyValue,
} from '#api/core/domain/template/PropertyValue.js';
import {
  EntityTranslation,
  EntityTranslationProps,
} from '#api/core/domain/entity/EntityTranslation.js';
import date from '#api/utils/date.js';
import {
  EntityTranslationDoesNotExistError,
  MissingTranslatedPropertyError,
  PropertyNotTranslatableError,
  RequiredTranslatedPropertyError,
} from './errors.js';
import { AbstractSelectProperty } from '../template/select/AbstractSelectProperty.js';
import { EntityDTO } from './EntityDTO.js';
import { EntityChanges } from './EntityChanges.js';
import { Thumbnail } from '../files/Thumbnail.js';

type CreateInput = {
  languages: LanguageISO6391[];
  template: Template;
  userId?: string;
  icon?: Icon;
};

type Icon = {
  id: string;
  label: string;
  type: string;
};

type Props = {
  translations: EntityTranslationProps[];
  template: Template;

  userId?: string;
  sharedId?: string;
  icon?: Icon;
  generatedToc?: boolean;
};

type SetTranslatedPropertyAssignmentsParams = {
  language: LanguageISO6391;
  assignments: PropertyAssignment[];
  partial?: boolean;
};

type UpdateProps = {
  icon?: Icon;
  generatedToc?: boolean;
};

class Entity {
  sharedId: string;

  translations: Record<string, EntityTranslation>;

  userId?: string;

  template: Template;

  icon?: Icon;

  generatedToc?: boolean;

  constructor(private props: Props) {
    this.userId = props.userId;
    this.template = props.template;
    this.icon = props.icon;

    this.sharedId = props.sharedId || SharedId.create().value;

    this.generatedToc = props?.generatedToc;
    this.translations = this.createTranslations(props.translations);
  }

  private createTranslations(props: EntityTranslationProps[]) {
    return props.reduce((acc, translation) => {
      const entityTranslation = new EntityTranslation({
        ...translation,
        metadata: translation.metadata,
      });

      entityTranslation.mergeMetadata(this.template.createDefaultPropertyAssignments());

      return {
        ...acc,
        [translation.language]: entityTranslation,
      };
    }, {});
  }

  validateRequiredProperties() {
    this.validatePropertyAssignments();
  }

  /**
   * Adds the installed languages the entity has no translation for yet (a language still being
   * installed), copying every value from the source language like the language clone job does.
   */
  ensureTranslations(installedLanguages: LanguageISO6391[], sourceLanguage: LanguageISO6391) {
    const source = this.getTranslation(sourceLanguage);

    installedLanguages
      .filter(language => !this.translations[language])
      .forEach(language => {
        this.translations[language] = source.copyForLanguage(language);
      });
  }

  /**
   * Sets translatable values of one translation. Unless `partial`, every translatable property of
   * the template must be provided.
   */
  setTranslatedPropertyAssignments({
    language,
    assignments,
    partial = false,
  }: SetTranslatedPropertyAssignmentsParams) {
    const translation = this.getTranslation(language);
    this.validateTranslatedAssignments({ language, assignments, partial });
    assignments.forEach(assignment => translation.setValue(assignment));
  }

  private validateTranslatedAssignments({
    language,
    assignments,
    partial,
  }: SetTranslatedPropertyAssignmentsParams) {
    const notTranslatable = assignments.find(assignment => !assignment.isTranslatable);
    if (notTranslatable) {
      throw new PropertyNotTranslatableError(language, notTranslatable.name);
    }

    const missing =
      !partial &&
      this.template.translatableProperties.find(
        property => !assignments.some(assignment => assignment.name === property.name)
      );
    if (missing) {
      throw new MissingTranslatedPropertyError(language, missing.name);
    }

    const emptyRequired = assignments.find(
      assignment => this.isRequired(assignment.name) && Entity.isEmpty(assignment)
    );
    if (emptyRequired) {
      throw new RequiredTranslatedPropertyError(language, emptyRequired.name);
    }
  }

  // The title has no required flag but every entity must have one.
  private isRequired(propertyName: string) {
    return (
      propertyName === 'title' ||
      this.template.allProperties.some(({ name, required }) => name === propertyName && required)
    );
  }

  private static isEmpty({ value }: PropertyAssignment) {
    return !value.some(
      entry => entry.value !== undefined && entry.value !== null && entry.value !== ''
    );
  }

  private validatePropertyAssignments() {
    this.template.allProperties.forEach(property =>
      this.getPropertyAssignments(property.name).forEach(pa => {
        property.validatePropertyAssignment(pa);
      })
    );
  }

  private setValue(value: PropertyAssignment, targetLanguage: LanguageISO6391) {
    if (value.isTranslatable) {
      this.setValueInLanguage(value, targetLanguage);
    } else {
      this.setValueInAllLanguages(value);
    }
  }

  private setValueInAllLanguages(value: PropertyAssignment) {
    this.translationsList.forEach(([_language, translation]) => translation.setValue(value));
  }

  private setValueInLanguage(value: PropertyAssignment, language: LanguageISO6391) {
    this.getTranslation(language).setValue(value);
  }

  private refreshEditDate() {
    const now = date.currentUTC();
    this.translationsList.forEach(([_language, translation]) => translation.refreshEditDate(now));
  }

  static create(input: CreateInput) {
    const { languages, userId, template, icon } = input;

    const translations: EntityTranslationProps[] = languages.map(language => ({
      language,
    }));

    return new Entity({ userId, translations, template, icon });
  }

  get asDTO(): EntityDTO {
    return {
      sharedId: this.sharedId,
      templateId: this.template.id,
      userId: this.userId,
      icon: this.icon,
      generatedToc: this.generatedToc,
      translations: this.translationsList.map(([_language, translation]) => translation.asDTO),
    };
  }

  get hasChanged() {
    return stringify(this.asDTO) !== stringify(this.previousVersion.asDTO);
  }

  get previousVersion() {
    return new Entity(this.props);
  }

  /** What changed since the entity was loaded, for the entities that keep a copy of it. */
  get changes(): EntityChanges {
    const previous = this.previousVersion;
    const changedNames = new Set<string>();

    new Set([...previous.languages, ...this.languages]).forEach(language => {
      const before = previous.translations[language]?.metadata ?? {};
      const after = this.translations[language]?.metadata ?? {};
      [...new Set([...Object.keys(before), ...Object.keys(after)])]
        .filter(name => stringify(before[name]?.value) !== stringify(after[name]?.value))
        .forEach(name => changedNames.add(name));
    });

    return new EntityChanges({
      sharedId: this.sharedId,
      title: changedNames.has('title'),
      icon: !Entity.isSameIcon(this.icon, previous.icon),
      template: this.template.id !== previous.template.id,
      propertyIds: this.template.allProperties
        .filter(property => changedNames.has(property.name))
        .map(property => property.id),
    });
  }

  get changedLanguages(): LanguageISO6391[] {
    const { translations: before, ...entityBefore } = this.previousVersion.asDTO;
    const { translations: after, ...entityAfter } = this.asDTO;

    if (stringify(entityBefore) !== stringify(entityAfter)) {
      return this.languages;
    }

    const withoutEditDate = (translation?: EntityTranslationProps) => {
      if (!translation) return undefined;
      const { editDate: _editDate, ...metadata } = translation.metadata || {};
      return stringify({ ...translation, metadata });
    };

    return after
      .filter(
        translation =>
          withoutEditDate(translation) !==
          withoutEditDate(before.find(previous => previous.language === translation.language))
      )
      .map(translation => translation.language);
  }

  /** Translations added since the entity was loaded; they have no stored row yet. */
  get newLanguages(): LanguageISO6391[] {
    return this.languages.filter(
      language => !this.props.translations.some(translation => translation.language === language)
    );
  }

  get translationsList() {
    return Object.entries(this.translations);
  }

  get languages(): LanguageISO6391[] {
    return Object.keys(this.translations) as LanguageISO6391[];
  }

  getTranslation(language: LanguageISO6391) {
    if (!this.translations[language]) {
      throw new EntityTranslationDoesNotExistError(language, this.languages);
    }
    return this.translations[language];
  }

  getValue<V = PropertyValue>(name: string, language: LanguageISO6391): PropertyAssignment<V> {
    return this.getTranslation(language).getValue(name);
  }

  getTitle(language: LanguageISO6391): string {
    return this.getValue<TextPropertyValue>('title', language).value[0].value;
  }

  getPropertyAssignments(name: string): PropertyAssignment[] {
    return this.translationsList.map(([_language, translation]) => translation.metadata[name]);
  }

  getRelationshipAssignmentsInheritingFromSelect(
    targetLanguage?: LanguageISO6391
  ): PropertyAssignment<SelectionEntry>[] {
    const language = targetLanguage || this.languages[0];

    const selectProperties = this.template.properties.filter(
      p =>
        p instanceof V1RelationshipProperty &&
        ['select', 'multiselect'].includes(p.inherit?.type || '')
    );

    return selectProperties.map(property =>
      this.getTranslation(language).getValue<SelectionEntry>(property.name)
    );
  }

  getSelectAssignmentsByThesaurusId(
    thesaurusId: string,
    targetLanguage?: LanguageISO6391
  ): PropertyAssignment<SelectionEntry>[] {
    const language = targetLanguage || this.languages[0];

    const selectProperties = this.template.properties.filter(
      p => p instanceof AbstractSelectProperty && p.content === thesaurusId
    );

    return selectProperties.map(property =>
      this.getTranslation(language).getValue<SelectionEntry>(property.name)
    );
  }

  setPropertyAssignments(
    propertyAssignments: PropertyAssignment[],
    targetLanguage: LanguageISO6391,
    shouldValidateForRequired = false
  ) {
    propertyAssignments.forEach(pa => this.setValue(pa, targetLanguage));

    if (shouldValidateForRequired) {
      this.validatePropertyAssignments();
    }
  }

  /**
   * Sets property assignments across all language translations of the entity.
   *
   * This method synchronizes the provided property assignments to all entity translations.
   *
   * @param propertyAssignments - Array of property assignments to set across all languages
   * @param shouldValidateForRequired - If true, validates that required properties have values. Defaults to false
   */
  setPropertyAssignmentsInAllLanguages(
    propertyAssignments: PropertyAssignment[],
    shouldValidateForRequired = false
  ) {
    propertyAssignments.forEach(pa => this.setValueInAllLanguages(pa));

    if (shouldValidateForRequired) {
      this.validatePropertyAssignments();
    }
  }

  changeTemplate(template: Template) {
    if (template.id === this.template.id) return;

    this.template = template;

    const defaultPropertyAssignments = template.createDefaultPropertyAssignments();

    this.translationsList.forEach(([_language, translation]) =>
      translation.mergeMetadata(defaultPropertyAssignments)
    );

    this.refreshEditDate();
  }

  update(props: UpdateProps) {
    const icon = 'icon' in props ? props.icon : this.icon;
    const generatedToc = props.generatedToc ?? this.generatedToc;

    if (!Entity.isSameIcon(icon, this.icon) || generatedToc !== this.generatedToc) {
      this.refreshEditDate();
    }

    this.icon = icon;
    this.generatedToc = generatedToc;
  }

  private static isSameIcon(a?: Icon, b?: Icon) {
    return a?.id === b?.id && a?.label === b?.label && a?.type === b?.type;
  }

  createMetadataValuesFromRelationships(
    properties: V1RelationshipProperty[],
    allRelations: RelationsV1Collection
  ) {
    const relationsForEntity = allRelations.getEntityRelations(this.sharedId);

    properties.forEach(property => {
      const value = Array.from(
        relationsForEntity
          .getRelationsBelongingToProperty(property)
          .uniqueByEntity()
          .map(r => ({
            value: r.entity,
            label: r.entityData.title,
            type: 'entity',
          }))
      );

      this.languages.map(language =>
        this.setValue(property.createPropertyAssignment({ value, language }), language)
      );
    });
  }

  getReferencedRelationshipEntitySharedIds(language: LanguageISO6391): Set<string> {
    const referenced = new Set<string>();
    for (const property of this.template.getRelationshipProperties()) {
      const assignment = this.getValue<RelationshipEntry>(property.name, language);
      for (const entry of assignment.value) {
        if (typeof entry.value === 'string') {
          referenced.add(entry.value);
        }
      }
    }
    return referenced;
  }

  getRelationshipValues(propertyName: string, language?: LanguageISO6391): RelationshipEntry[] {
    const lang = language ?? this.languages[0];
    const translation = this.translationsList.find(([l]) => l === lang)?.[1];
    const assignment = translation?.metadata[propertyName];
    return (assignment?.value as RelationshipEntry[] | undefined) ?? [];
  }

  denormalizeRelationshipProps(relatedEntities: Record<IndexTypes, Entity | undefined>) {
    this.template.getRelationshipProperties().forEach(property => {
      this.languages.forEach(language => {
        const current = this.getValue<RelationshipEntry>(property.name, language);
        const denormalizedItems = this.denormalizeRelationshipValue(property, current.value, {
          language,
          relatedEntities,
        });

        this.setValue(
          property.createPropertyAssignment({ value: denormalizedItems, language }),
          language
        );
      });
    });
  }

  private denormalizeRelationshipValue(
    property: V1RelationshipProperty,
    value: RelationshipEntry[],
    context: {
      language: LanguageISO6391;
      relatedEntities: Record<IndexTypes, Entity | undefined>;
      seenSharedIds?: ReadonlySet<string>;
    }
  ): RelationshipEntry[] {
    const { language, relatedEntities, seenSharedIds = new Set() } = context;

    return value.map(item => {
      const sharedId = item.value as string;
      if (seenSharedIds.has(sharedId)) {
        return item;
      }

      const related = relatedEntities[sharedId];
      if (!related) {
        return item;
      }

      const inheritedProp = related.template.properties.find(
        p => p.id.toString() === property.inheritedPropertyId
      );

      return {
        type: 'entity',
        value: item.value,
        label: related.getTitle(language),
        ...(item.attributes !== undefined ? { attributes: item.attributes } : {}),
        ...(related.icon ? { icon: related.icon } : {}),
        ...(inheritedProp
          ? {
              inheritedValue:
                inheritedProp instanceof V1RelationshipProperty
                  ? this.denormalizeRelationshipValue(
                      inheritedProp,
                      related.getValue<RelationshipEntry>(inheritedProp.name, language).value,
                      {
                        language,
                        relatedEntities,
                        seenSharedIds: new Set(seenSharedIds).add(sharedId),
                      }
                    )
                  : related.getValue(inheritedProp.name, language).value,
              inheritedType: inheritedProp.type,
            }
          : {}),
      };
    });
  }

  setPreview(thumbnails: Thumbnail[], defaultLanguage: LanguageISO6391): void {
    this.translationsList.forEach(([language, translation]) => {
      const match =
        thumbnails.find(t => t.language === language) ??
        thumbnails.find(t => t.language === defaultLanguage) ??
        thumbnails[0];
      translation.preview = match?.filename;
    });
  }
}

export { Entity };
export type { Icon as EntityIcon, Props as EntityProps };
