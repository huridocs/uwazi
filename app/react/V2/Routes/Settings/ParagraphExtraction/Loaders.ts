import { IncomingHttpHeaders } from 'http';
import { LoaderFunction } from 'react-router';
import * as extractorsAPI from '#V2/api/paragraphExtractor/extractors.js';
import * as pxParagraphApi from '#V2/api/paragraphExtractor/paragraphs.js';
import * as pxEntitiesApi from '#V2/api/paragraphExtractor/entities.js';
import * as entitiesApi from '#V2/api/entities/index.js';
import * as templatesApi from '#V2/api/templates/index.js';
import { settingsAtom } from '#V2/atoms/settingsAtom.js';
import {
  PXEntityLoaderResponse,
  PXEntityQuery,
  PXParagraphQuery,
  PXParagraphLoaderResponse,
  TablePXEntityParagraphRow,
} from '#V2/shared/ParagraphExtractionTypes.js';
import { searchParamsFromSearchParams } from '#app/utils/routeHelpers.js';
import { ClientEntitySchema } from '#app/istore.js';
import { apiErrorToRequestError } from '#V2/shared/errorUtils.js';
import { getStore } from '#shared/atomStore/index.js';

const PAGE_SIZE = 30;

const ParagraphExtractorLoader =
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  async () => {
    const extractors = await extractorsAPI.get(headers);
    return { extractors };
  };

const PXEntityLoader =
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  async ({ request, params: { extractorId } }): Promise<PXEntityLoaderResponse> => {
    const urlSearchParams = new URLSearchParams(request.url.split('?')[1]);
    const { page = '1', status } = searchParamsFromSearchParams(urlSearchParams);

    if (!extractorId) {
      return {
        rows: [],
        page: { number: page, size: PAGE_SIZE },
        totalRows: 0,
      };
    }

    const query: PXEntityQuery = {
      id: extractorId,
      page: { number: Number(page), size: PAGE_SIZE },
      ...(status ? { filter: { status: [status].flat() } } : {}),
    };

    const fetchData = async () => {
      const [extractors, pxEntityRows] = await Promise.all([
        extractorsAPI.get(headers),
        pxEntitiesApi.get(query, headers),
      ]);

      const rows =
        pxEntityRows.rows?.map(row => ({
          ...row,
          rowId: row.entity._id!.toString(),
        })) || [];

      return {
        rows,
        page: pxEntityRows.page,
        totalRows: pxEntityRows.totalRows,
        extractor: extractors.find(ext => ext._id === extractorId),
      };
    };

    return fetchData();
  };

const getPXProperties = (
  entity: ClientEntitySchema,
  textProperty: string,
  paragraphNumberProperty: string
) => {
  const extractedParagraph: TablePXEntityParagraphRow = {
    sharedId: entity.sharedId!,
    title: entity.title!,
    language: entity.language!,
    template: entity.template?.toString()!,
    rowId: entity._id!.toString(),
    paragraphText: entity.metadata?.[textProperty]?.[0]?.value?.toString() || '',
    paragraphNumber: Number(entity.metadata?.[paragraphNumberProperty]?.[0]?.value) || 0,
    _id: entity._id?.toString() || '',
  };
  return extractedParagraph;
};

const PXParagraphLoader =
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  // eslint-disable-next-line max-statements
  async ({
    request,
    params: { sharedId = '', extractorId = '' },
  }): Promise<PXParagraphLoaderResponse> => {
    const urlSearchParams = new URLSearchParams(request.url.split('?')[1]);
    const { page = '1' } = searchParamsFromSearchParams(urlSearchParams);

    const result: PXParagraphLoaderResponse = {
      rows: [],
      page: { number: page, size: PAGE_SIZE },
      totalRows: 0,
    };

    const defaultLanguage = getStore()
      .get(settingsAtom)
      ?.languages?.find(lang => lang.default);

    const extractors = await extractorsAPI.get(headers);
    const extractor = extractors.find(ext => ext._id === extractorId);

    if (!extractorId || !sharedId || !extractor) return result;

    const query: PXParagraphQuery = {
      id: sharedId,
      extractorId,
      page: { number: Number(page), size: PAGE_SIZE },
    };

    const [paragraphs, entityResponse, [templates, templatesError]] = await Promise.all([
      pxParagraphApi.getByParagraphExtractorId(query, headers),
      entitiesApi.getBySharedId({ sharedId, language: defaultLanguage?.key || '' }, headers),
      templatesApi.getAll(headers),
    ]);

    if (templatesError) throw apiErrorToRequestError(templatesError);

    const [entities] = entityResponse;
    const [sourceEntity] = entities || [];

    const template = templates.find(temp => temp._id === extractor.targetTemplateId);
    const textProperty = template?.properties?.find(
      property => property._id === extractor.paragraphPropertyId
    );
    const numberProperty = template?.properties?.find(
      property => property._id === extractor.paragraphNumberPropertyId
    );

    const paragraphsRows = paragraphs.rows?.map(row => {
      const [defaultLanguageEntity, ...otherLanguagesEntities] = row.entities.map(entity =>
        getPXProperties(entity, textProperty?.name || '', numberProperty?.name || '')
      );

      return {
        ...defaultLanguageEntity,
        subRows: otherLanguagesEntities.length ? otherLanguagesEntities : undefined,
      };
    });

    return {
      rows: paragraphsRows,
      page: paragraphs.page,
      totalRows: paragraphs.totalRows,
      extractor,
      sourceEntity,
    };
  };

export { ParagraphExtractorLoader, PXEntityLoader, PXParagraphLoader, PAGE_SIZE };
