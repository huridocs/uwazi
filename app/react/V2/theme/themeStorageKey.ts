import type { ThemeMode } from './tokens.js';

const themeStorageKey = (mode: ThemeMode, key: string) => `${mode}:${key}`;

export { themeStorageKey };
