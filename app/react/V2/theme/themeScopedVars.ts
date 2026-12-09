import { getButtonThemeVars } from '#V2/theme/buttonThemeVars.js';
import {
  getBannerThemeVars,
  getCardThemeVars,
  getControlThemeVars,
  getSurfaceThemeVars,
} from '#V2/theme/surfaceThemeVars.js';
import { getActionThemeVars, getDerivedThemeVars } from '#V2/theme/themeBaseVars.js';
import { getThemeRoles, getThemeRoleVars } from '#V2/theme/themeRoles.js';
import { getPresetId, type ResolvedThemeVars, toCompatibilityVars } from '#V2/theme/themes.js';
import { getTypographyThemeVars } from './typographyThemeVars.js';
import { getLayoutThemeVars } from './layoutThemeVars.js';

const getScopedThemeVars = (
  presetId: ReturnType<typeof getPresetId>,
  resolved: ResolvedThemeVars
): Record<string, string> => {
  const roles = getThemeRoles(presetId, resolved);

  return {
    ...resolved,
    ...getThemeRoleVars(roles),
    ...toCompatibilityVars(resolved),
    ...getDerivedThemeVars(roles.chrome),
    ...getActionThemeVars(presetId, roles),
    ...getButtonThemeVars(presetId, resolved, roles),
    ...getControlThemeVars(presetId, resolved, roles),
    ...getSurfaceThemeVars(presetId, resolved, roles),
    ...getCardThemeVars(presetId, resolved, roles),
    ...getBannerThemeVars(presetId, resolved, roles),
    ...getTypographyThemeVars(),
    ...getLayoutThemeVars(presetId),
    '--header-chip-hover': 'var(--color-theme-surface-parchment, var(--color-theme-bg-primary))',
    '--beacon-pill-rest': 'var(--color-theme-surface-warm, var(--color-theme-bg-warm))',
    '--beacon-pill-open': 'var(--color-theme-surface-muted, var(--color-theme-bg-muted))',
  };
};

export { getScopedThemeVars };
