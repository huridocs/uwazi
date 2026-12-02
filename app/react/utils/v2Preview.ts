const V2_PREVIEW_COOKIE = 'uwazi_v2_preview';
const PREVIEW_COOKIE_V2 = `${V2_PREVIEW_COOKIE}=1; Path=/; SameSite=Lax; HttpOnly`;
const PREVIEW_COOKIE_V1 = `${V2_PREVIEW_COOKIE}=0; Path=/; SameSite=Lax; HttpOnly`;

type Version = 'v1' | 'v2';
type VersionChoice = Version | 'absent';

type PreviewableSettings = {
  themeCustomization?: boolean;
  features?: { [key: string]: unknown };
};

type V2PreviewRequest = {
  search: string;
  cookieHeader?: string;
  /** Tenant opt-out. V2 is the default when this is absent or false. */
  frontendV1?: boolean;
};

type V2PreviewResult<T extends PreviewableSettings> = {
  settings: T;
  setCookie?: string;
};

const readCookie = (cookieHeader: string | undefined, name: string): string | undefined => {
  if (!cookieHeader) return undefined;
  const match = cookieHeader
    .split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${name}=`));
  return match?.slice(name.length + 1);
};

const queryChoice = (search: string): VersionChoice => {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (!params.has('v2')) return 'absent';
  const value = (params.get('v2') ?? '').toLowerCase();
  if (value === '' || value === '1' || value === 'true') return 'v2';
  if (value === '0' || value === 'false') return 'v1';
  return 'absent';
};

const cookieChoice = (cookieHeader: string | undefined): VersionChoice => {
  const value = readCookie(cookieHeader, V2_PREVIEW_COOKIE);
  if (value === '1') return 'v2';
  if (value === '0') return 'v1';
  return 'absent';
};

const resolveFrontendVersion = (
  request: V2PreviewRequest
): { version: Version; setCookie?: string } => {
  const query = queryChoice(request.search);
  if (query === 'v2') return { version: 'v2', setCookie: PREVIEW_COOKIE_V2 };
  if (query === 'v1') return { version: 'v1', setCookie: PREVIEW_COOKIE_V1 };

  const cookie = cookieChoice(request.cookieHeader);
  if (cookie !== 'absent') return { version: cookie };

  return { version: request.frontendV1 ? 'v1' : 'v2' };
};

const applyVersion = <T extends PreviewableSettings>(settings: T, version: Version): T => {
  const on = version === 'v2';
  const next: T = { ...settings, themeCustomization: on };
  next.features = {
    ...settings.features,
    newHeader: on,
    featureFlagLibraryV2: on,
    featureFlagEntityViewerv2: on,
    themeCustomization: on,
  };
  return next;
};

/**
 * The HttpOnly preview cookie is invisible to client loaders. Rebuild it from the
 * version the atom is already showing when that version is an override of the tenant.
 */
const clientVersionCookie = (
  frontendV1: boolean,
  atomThemeCustomization: unknown
): string | undefined => {
  if (typeof atomThemeCustomization !== 'boolean') return undefined;
  if (atomThemeCustomization && frontendV1) return `${V2_PREVIEW_COOKIE}=1`;
  if (!atomThemeCustomization && !frontendV1) return `${V2_PREVIEW_COOKIE}=0`;
  return undefined;
};

const previewThemeCustomization = (
  frontendV1: boolean | undefined,
  request: V2PreviewRequest
): boolean => resolveFrontendVersion({ ...request, frontendV1 }).version === 'v2';

const applyV2Preview = <T extends PreviewableSettings>(
  settings: T,
  request: V2PreviewRequest
): V2PreviewResult<T> => {
  const { version, setCookie } = resolveFrontendVersion(request);
  return { settings: applyVersion(settings, version), setCookie };
};

export { applyV2Preview, clientVersionCookie, previewThemeCustomization };
