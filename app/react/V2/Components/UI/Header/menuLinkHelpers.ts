import { t } from '#app/I18N/index.js';
import type { DropdownItem } from './Dropdown.js';

type HeaderLink = {
  id?: string;
  _id?: string;
  localId?: string;
  title: string;
  url?: string;
  type: 'link' | 'group';
  sublinks?: HeaderLink[];
};

const linkKey = (link: HeaderLink) => String(link.id ?? link._id ?? link.localId ?? link.title);
const menuLabel = (title: string): string => t('Menu', title, null, false);

const toDropdownItem = (sublink: HeaderLink): DropdownItem => {
  const url = sublink.url || '/';
  return { title: menuLabel(sublink.title), url, isExternal: url.startsWith('http') };
};

const panelRoundClass = (isFirst: boolean, isLast: boolean) => {
  if (isFirst && isLast) return 'rounded-md';
  if (isFirst) return 'rounded-t-md';
  if (isLast) return 'rounded-b-md';
  return '';
};

export { linkKey, menuLabel, toDropdownItem, panelRoundClass };
export type { HeaderLink };
