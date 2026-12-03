import { applyV2Preview, clientVersionCookie, previewThemeCustomization } from '../v2Preview.js';

const tenantSettings = {
  site_name: 'Uwazi',
  themeCustomization: false,
  features: {
    newHeader: false,
    featureFlagLibraryV2: true,
    featureFlagEntityViewerv2: false,
    themeCustomization: true,
    paragraphExtraction: true,
    aiAssistant: false,
  },
};

const expectV2 = (settings: typeof tenantSettings) => {
  expect(settings.themeCustomization).toBe(true);
  expect(settings.features).toEqual({
    newHeader: true,
    featureFlagLibraryV2: true,
    featureFlagEntityViewerv2: true,
    themeCustomization: true,
    paragraphExtraction: true,
    aiAssistant: false,
  });
};

const expectV1 = (settings: typeof tenantSettings) => {
  expect(settings.themeCustomization).toBe(false);
  expect(settings.features).toEqual({
    newHeader: false,
    featureFlagLibraryV2: false,
    featureFlagEntityViewerv2: false,
    themeCustomization: false,
    paragraphExtraction: true,
    aiAssistant: false,
  });
};

describe('applyV2Preview', () => {
  it('serves frontend v2 when there is no flag, query or cookie', () => {
    const result = applyV2Preview(tenantSettings, { search: '' });

    expectV2(result.settings);
    expect(result.setCookie).toBeUndefined();
  });

  it('serves frontend v1 when frontendv1 is set and nothing overrides it', () => {
    const result = applyV2Preview(tenantSettings, { search: '?search=foo', frontendV1: true });

    expectV1(result.settings);
    expect(result.setCookie).toBeUndefined();
  });

  it('forces v2 and stores the cookie for ?v2, ?v2=1 and ?v2=true', () => {
    ['?v2', '?v2=1', '?v2=true'].forEach(search => {
      const result = applyV2Preview(tenantSettings, { search, frontendV1: true });

      expectV2(result.settings);
      expect(result.setCookie).toBe('uwazi_v2_preview=1; Path=/; SameSite=Lax; HttpOnly');
    });
  });

  it('forces v1 and stores the cookie for ?v2=0 and ?v2=false', () => {
    ['?v2=0', '?v2=false'].forEach(search => {
      const result = applyV2Preview(tenantSettings, {
        search,
        cookieHeader: 'uwazi_v2_preview=1',
      });

      expectV1(result.settings);
      expect(result.setCookie).toBe('uwazi_v2_preview=0; Path=/; SameSite=Lax; HttpOnly');
    });
  });

  it('follows the cookie when the query is absent', () => {
    const v2 = applyV2Preview(tenantSettings, {
      search: '',
      cookieHeader: 'locale=en; uwazi_v2_preview=1',
      frontendV1: true,
    });
    expectV2(v2.settings);
    expect(v2.setCookie).toBeUndefined();

    const v1 = applyV2Preview(tenantSettings, {
      search: '',
      cookieHeader: 'uwazi_v2_preview=0',
    });
    expectV1(v1.settings);
    expect(v1.setCookie).toBeUndefined();
  });

  it('lets the query override the cookie', () => {
    const result = applyV2Preview(tenantSettings, {
      search: '?v2=0',
      cookieHeader: 'uwazi_v2_preview=1',
    });

    expectV1(result.settings);
    expect(result.setCookie).toBe('uwazi_v2_preview=0; Path=/; SameSite=Lax; HttpOnly');
  });

  it('ignores an unknown v2 value and falls through to the cookie or the flag', () => {
    const fromCookie = applyV2Preview(tenantSettings, {
      search: '?v2=banana',
      cookieHeader: 'uwazi_v2_preview=0',
    });
    expectV1(fromCookie.settings);
    expect(fromCookie.setCookie).toBeUndefined();

    const fromFlag = applyV2Preview(tenantSettings, { search: '?v2=banana', frontendV1: true });
    expectV1(fromFlag.settings);
    expect(fromFlag.setCookie).toBeUndefined();
  });
});

describe('previewThemeCustomization', () => {
  it('follows the same version as the shell', () => {
    expect(previewThemeCustomization(false, { search: '' })).toBe(true);
    expect(previewThemeCustomization(true, { search: '' })).toBe(false);
    expect(previewThemeCustomization(true, { search: '?v2=1' })).toBe(true);
    expect(previewThemeCustomization(false, { search: '?v2=0' })).toBe(false);
    expect(
      previewThemeCustomization(true, { search: '', cookieHeader: 'uwazi_v2_preview=1' })
    ).toBe(true);
    expect(
      previewThemeCustomization(false, { search: '', cookieHeader: 'uwazi_v2_preview=0' })
    ).toBe(false);
  });
});

describe('clientVersionCookie', () => {
  it('rebuilds only an override the atom is already showing', () => {
    expect(clientVersionCookie(true, true)).toBe('uwazi_v2_preview=1');
    expect(clientVersionCookie(false, false)).toBe('uwazi_v2_preview=0');
    expect(clientVersionCookie(false, true)).toBeUndefined();
    expect(clientVersionCookie(true, false)).toBeUndefined();
    expect(clientVersionCookie(false, undefined)).toBeUndefined();
  });
});
