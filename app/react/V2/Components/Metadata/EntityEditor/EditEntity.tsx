import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAtomValue } from 'jotai';
import { useFormState, useWatch } from 'react-hook-form';
import { t } from '#app/I18N/index.js';
import {
  currentAndTranslationMetadata,
  filterReferencedPendingAttachments,
} from '#shared/entitySave/mediaMetadata.js';
import { templatesAtom } from '#V2/atoms/templatesAtom.js';
import { thesauriAtom } from '#V2/atoms/thesauriAtom.js';
import { localeAtom, settingsAtom, translationsAtom } from '#V2/atoms/index.js';
import { MultiselectListOption } from '../../Forms/index.js';
import { TitleField, IconField, TemplateField } from './Components/index.js';
import { useInstalledEntityLanguages } from './Components/useInstalledEntityLanguages.js';
import { EditEntityPropertyField } from './EditEntityPropertyField.js';
import type { EditEntityProps } from './editEntityTypes.js';
import {
  mapTemplateProperty,
  type EditEntityFormValues,
} from './functions/buildEditEntityDefaultValues.js';
import {
  buildEditEntitySaveInput,
  mediaPropertyNamesForSave,
  planSharedMetadataSync,
  isEntityEditorDirty,
} from './functions/editEntityMetadata.js';
import { rekeyEditEntityLanguage } from './functions/entityTranslations.js';
import { metadataFormKey, metadataFormPath } from './functions/formatMetadataForForm.js';
import {
  applyEditEntityErrors,
  getFirstEditEntityErrorPath,
  type EditEntityErrors,
} from './functions/editEntityErrors.js';
import { findFirstErrorPath, focusAndScrollToInvalidField } from './functions/focusInvalidField.js';
import {
  alignGroupedRelationshipValues,
  getGroupedRelationshipSyncPairs,
  groupRelationshipProperties,
  syncGroupedRelationshipMetadata,
} from './functions/relationshipGrouping.js';
import { sortByTemplatePropertyOrder } from '../sortByTemplatePropertyOrder.js';
import { sortAvailableTemplates } from './functions/sortAvailableTemplates.js';
import { templateTitleField } from '../templateTitleField.js';
import {
  defaultRelationshipLookup,
  mergeRelationshipLookupOptions,
  type RelationshipLookupSearchArgs,
} from './functions/relationshipFieldHelpers.js';
import { usePdfFill } from './Components/EntityPdfFill.js';
import { TranslationPendingReporter } from './Components/TranslationPendingReporter.js';
import { TranslationServiceAvailabilityProvider } from './Components/TranslationServiceAvailability.js';

/* eslint-disable max-statements, max-lines -- orchestrator: watches, sync effects, submit, lookup cache */
const EditEntity = ({
  formId,
  entity,
  form: formContext,
  mediaUpload,
  onSave,
  disabled = false,
  errors,
  onDirtyChange,
  onTranslationPendingChange,
  onRegisterCancelTranslations,
  onTranslationSaveAttempt,
  onEditSource,
  relationshipLookup = defaultRelationshipLookup,
  mainDocumentId,
}: EditEntityProps) => {
  const templates = useAtomValue(templatesAtom);
  const thesauri = useAtomValue(thesauriAtom);
  const settings = useAtomValue(settingsAtom);
  const uiLocale = useAtomValue(localeAtom) || 'en';
  const translations = useAtomValue(translationsAtom);
  const { current: language } = useInstalledEntityLanguages();
  const { handleSubmit, control, getValues, setValue, reset, setError, watch } = formContext;
  const { isDirty } = useFormState({ control });
  const selectedTemplate = useWatch({ control, name: 'template' });
  const previousTemplateRef = useRef(selectedTemplate);
  const [metadataEpoch, setMetadataEpoch] = useState(0);
  const { draftPropertySelections } = usePdfFill();
  const languageRef = useRef(language);
  const translationCount = useRef(0);
  const reportTranslationCount = useCallback(
    (count: number) => {
      translationCount.current = count;
      onTranslationPendingChange?.(count > 0);
    },
    [onTranslationPendingChange]
  );

  useEffect(() => {
    onDirtyChange?.(isEntityEditorDirty(isDirty, draftPropertySelections.length));
  }, [draftPropertySelections.length, isDirty, onDirtyChange]);

  const availableTemplates = useMemo(() => {
    const options = templates.map(template => ({
      searchLabel: t(template._id, template.name, null, false),
      value: template._id,
      color: template.color,
    }));
    return sortAvailableTemplates(
      options,
      translations.reduce(locale => locale, uiLocale)
    );
  }, [templates, translations, uiLocale]);

  const activeTemplate = useMemo(
    () =>
      templates.find(template => template._id === selectedTemplate) ||
      templates.find(template => template._id === entity?.template),
    [entity?.template, selectedTemplate, templates]
  );
  const titleField = templateTitleField(activeTemplate);

  const metadataProperties = useMemo(
    () => activeTemplate?.properties?.map(mapTemplateProperty) || [],
    [activeTemplate]
  );

  useEffect(() => {
    const previous = languageRef.current;
    if (!previous || !language || previous === language) return;
    languageRef.current = language;
    reset(
      rekeyEditEntityLanguage({
        values: getValues(),
        fromLanguage: previous,
        toLanguage: language,
        metadataProperties,
      }),
      { keepDirty: true }
    );
  }, [getValues, language, metadataProperties, reset]);
  const displayProperties = useMemo(
    () =>
      sortByTemplatePropertyOrder(
        groupRelationshipProperties(metadataProperties),
        activeTemplate?.properties
      ),
    [activeTemplate?.properties, metadataProperties]
  );
  const {
    entityAttachments,
    pendingAttachments,
    registerPendingAttachment,
    removePendingAttachment,
  } = mediaUpload;

  const mediaPropertyNames = useMemo(
    () => mediaPropertyNamesForSave(metadataProperties),
    [metadataProperties]
  );
  const mediaFormKeys = useMemo(
    () => new Set([...mediaPropertyNames].map(name => metadataFormKey(name))),
    [mediaPropertyNames]
  );

  const removePendingAttachmentIfUnused = useCallback(
    (fileLocalID: string) => {
      const stillReferenced =
        filterReferencedPendingAttachments(
          [{ fileLocalID }],
          currentAndTranslationMetadata(getValues('metadata'), getValues('translations')),
          mediaFormKeys
        ).length > 0;
      if (!stillReferenced) removePendingAttachment(fileLocalID);
    },
    [getValues, mediaFormKeys, removePendingAttachment]
  );

  const isMetadataReady = metadataProperties.every(
    property =>
      metadataEpoch >= 0 && getValues('metadata')?.[metadataFormKey(property.name)] !== undefined
  );

  useEffect(() => {
    const templateChanged = previousTemplateRef.current !== selectedTemplate;
    previousTemplateRef.current = selectedTemplate;
    const plan = planSharedMetadataSync({
      currentValues: getValues(),
      metadataProperties,
      entityMetadata: entity?.metadata,
      commonProperties: activeTemplate?.commonProperties,
      options: { force: templateChanged },
    });
    if (plan.type === 'noop') {
      setMetadataEpoch(value => value + 1);
      return;
    }
    reset(plan.values, plan.options);
    setMetadataEpoch(value => value + 1);
  }, [
    activeTemplate?.commonProperties,
    entity?.metadata,
    getValues,
    metadataProperties,
    reset,
    selectedTemplate,
  ]);

  useEffect(() => {
    const pairs = getGroupedRelationshipSyncPairs(displayProperties);
    if (!pairs.length) return undefined;
    const mains = new Set<string>(pairs.map(pair => metadataFormPath(pair.mainName)));
    const metadata = getValues('metadata') ?? {};
    const seeded = syncGroupedRelationshipMetadata(metadata, displayProperties);
    pairs.forEach(({ mainName, otherNames }) => {
      [mainName, ...otherNames].forEach(name => {
        const key = metadataFormKey(name);
        const next = seeded[key] ?? [];
        if (JSON.stringify(metadata[key] ?? []) !== JSON.stringify(next)) {
          setValue(metadataFormPath(name), next);
        }
      });
    });
    const sync = () => {
      pairs.forEach(({ mainName, otherNames }) => {
        const sourceValues = getValues(metadataFormPath(mainName)) ?? [];
        otherNames.forEach(name => {
          const path = metadataFormPath(name);
          const currentValues = getValues(path) ?? [];
          const aligned = alignGroupedRelationshipValues(sourceValues, currentValues);
          if (JSON.stringify(currentValues) !== JSON.stringify(aligned)) {
            setValue(path, aligned);
          }
        });
      });
    };
    const { unsubscribe } = watch((_values, info) => {
      if (info.name && mains.has(info.name)) sync();
    });
    return unsubscribe;
  }, [displayProperties, getValues, setValue, watch]);

  const relationshipLookupCache = useMemo(
    () => new Map<string, MultiselectListOption[]>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entity?._id, activeTemplate?._id]
  );

  const relationshipLookupSearch = useCallback(
    async (args: RelationshipLookupSearchArgs) =>
      Promise.resolve(mergeRelationshipLookupOptions({ ...args, cache: relationshipLookupCache })),
    [relationshipLookupCache]
  );

  useEffect(() => {
    if (!errors) return;
    applyEditEntityErrors(setError, errors, metadataProperties);
    const firstErrorPath = getFirstEditEntityErrorPath(errors, metadataProperties);
    if (firstErrorPath) {
      requestAnimationFrame(() => focusAndScrollToInvalidField(firstErrorPath));
    }
  }, [errors, metadataProperties, setError]);

  const submit = handleSubmit(
    async values => {
      if (translationCount.current > 0) {
        onTranslationSaveAttempt?.();
        return;
      }
      await onSave?.(
        buildEditEntitySaveInput({
          entity,
          values,
          metadataProperties,
          pendingAttachments,
          mediaPropertyNames,
          currentLanguage: language ?? entity?.language ?? 'en',
          languages: settings.languages ?? [],
          mainDocumentId,
          draftPropertySelections,
        })
      );
    },
    invalidErrors => focusAndScrollToInvalidField(findFirstErrorPath(invalidErrors))
  );

  return (
    <TranslationServiceAvailabilityProvider>
      <TranslationPendingReporter
        onCount={reportTranslationCount}
        onCancel={onRegisterCancelTranslations}
      />
      <form
        id={formId}
        onSubmit={submit}
        className="flex w-full min-w-0 flex-col gap-3 font-sans text-base text-ink"
        data-testid="entity-edit-form"
      >
        <TitleField<EditEntityFormValues>
          context={titleField.context}
          label={titleField.label}
          field="title"
          registerOptions={{ required: true }}
          disabled={disabled}
        />
        <IconField disabled={disabled} />
        <TemplateField<EditEntityFormValues>
          context="System"
          label="Template"
          field="template"
          registerOptions={{ required: true }}
          disabled={disabled}
          options={availableTemplates}
          hideFilters
        />
        {isMetadataReady && (
          <Fragment key={selectedTemplate}>
            {displayProperties.map(property => (
              <div key={property._id} className="flex flex-col gap-1">
                <EditEntityPropertyField
                  property={property}
                  disabled={disabled}
                  activeTemplateId={activeTemplate?._id ?? ''}
                  thesauri={thesauri}
                  templates={templates}
                  metadataProperties={metadataProperties}
                  entityMetadata={entity?.metadata}
                  entitySharedId={entity?.sharedId ?? 'NEW_ENTITY'}
                  entityAttachments={entityAttachments}
                  pendingAttachments={pendingAttachments}
                  registerPendingAttachment={registerPendingAttachment}
                  removePendingAttachmentIfUnused={removePendingAttachmentIfUnused}
                  onEditSource={onEditSource}
                  relationshipLookup={relationshipLookup}
                  relationshipLookupSearch={relationshipLookupSearch}
                />
              </div>
            ))}
          </Fragment>
        )}
      </form>
    </TranslationServiceAvailabilityProvider>
  );
};

const submitEditEntityForm = (formId: string) => {
  const formElement = document.getElementById(formId);
  if (formElement instanceof HTMLFormElement) formElement.requestSubmit();
};

export { EditEntity, submitEditEntityForm };
export type { EditEntityErrors, EditEntityFormValues, EditEntityProps };
