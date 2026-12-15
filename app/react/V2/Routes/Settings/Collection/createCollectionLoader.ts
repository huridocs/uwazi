import { IncomingHttpHeaders } from 'http';
import { LoaderFunction } from 'react-router';
import * as FilesAPI from '#V2/api/files/index.js';
import * as TemplatesAPI from '#V2/api/templates/index.js';
import { settingsAtom } from '#V2/atoms/settingsAtom.js';
import type { V2Services } from '#V2/services/types.js';
import { apiErrorToRequestError, throwApiError } from '#V2/shared/errorUtils.js';
import { clientVersionCookie, previewThemeCustomization } from '#app/utils/v2Preview.js';
import { isClient } from '#app/utils/index.js';
import { getStore } from '#shared/atomStore/index.js';
import type { ClientSettings } from '#app/apiResponseTypes.js';

type SettingsWithVersionFlag = ClientSettings & {
  themeCustomization?: boolean;
  frontendv1?: boolean;
};

/**
 * Loader factory for the Collection settings route.
 *
 * Settings reads go through `services.settings`. Templates and custom uploads stay on `#V2/api`
 * until those services cover them.
 */
const createCollectionLoader =
  (services: V2Services) =>
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  async ({ request }) => {
    const [raw, settingsError] = await services.settings.get({ headers });
    if (settingsError) throwApiError(settingsError);

    const {
      themeCustomization: _themeFlag,
      frontendv1: frontendV1Flag,
      ...settings
    } = (raw ?? {}) as SettingsWithVersionFlag;
    const headerCookie = typeof headers?.cookie === 'string' ? headers.cookie : undefined;
    const cookieHeader = headerCookie ?? request.headers.get('cookie') ?? undefined;
    const hydratedPreview =
      isClient && !cookieHeader
        ? clientVersionCookie(
            Boolean(frontendV1Flag),
            getStore().get(settingsAtom).themeCustomization
          )
        : undefined;
    const [[templates, templatesError], customFilesRaw] = await Promise.all([
      TemplatesAPI.getAll(headers),
      FilesAPI.getByType('custom', headers),
    ]);
    if (templatesError) throw apiErrorToRequestError(templatesError);
    const customUploadFiles = Array.isArray(customFilesRaw) ? customFilesRaw : [];
    return {
      settings,
      templates,
      themeCustomization: previewThemeCustomization(Boolean(frontendV1Flag), {
        search: new URL(request.url).search,
        cookieHeader: cookieHeader ?? hydratedPreview,
      }),
      customUploadFiles,
    };
  };

export { createCollectionLoader };
export type { SettingsWithVersionFlag };
