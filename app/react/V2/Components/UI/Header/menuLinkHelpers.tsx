import React from 'react';
import { t } from '#app/I18N/index.js';
import { I18NLink } from '#app/I18N/I18NLinkV2.js';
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

const renderHeaderMenuLink = ({
  item,
  className,
  isOpen,
  onNavigate,
}: {
  item: DropdownItem;
  className: string;
  isOpen: boolean;
  onNavigate: () => void;
}) => {
  const tabIndex = isOpen ? 0 : -1;
  return item.isExternal ? (
    <a
      href={item.url}
      className={className}
      target="_blank"
      rel="noreferrer"
      role="menuitem"
      tabIndex={tabIndex}
      onClick={onNavigate}
    >
      {item.title}
    </a>
  ) : (
    <I18NLink
      to={item.url}
      className={className}
      activeClassname="header-bar-panel-item-active"
      role="menuitem"
      tabIndex={tabIndex}
      onClick={onNavigate}
    >
      {item.title}
    </I18NLink>
  );
};

export { linkKey, menuLabel, toDropdownItem, panelRoundClass, renderHeaderMenuLink };
export type { HeaderLink };
