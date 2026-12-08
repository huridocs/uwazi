import React from 'react';
import { I18NLink } from '#app/I18N/I18NLinkV2.js';
import { BaseDropdown } from './BaseDropdown.js';
import { HeaderIcon, headerChipClass, joinActive } from './headerIcons.js';

type MenuSize = 'regular' | 'small';

type DropdownItem = {
  title: string;
  url: string;
  isExternal?: boolean;
};

type DropdownProps = {
  title: string;
  items: DropdownItem[];
  className?: string;
  size?: MenuSize;
};

const chipFor = (size: MenuSize) =>
  size === 'small'
    ? 'header-bar-button relative flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors'
    : `relative ${headerChipClass}`;

const roundedFor = (isFirst: boolean, isLast: boolean): string => {
  if (isFirst && isLast) return 'rounded-md';
  if (isFirst) return 'rounded-t-md';
  if (isLast) return 'rounded-b-md';
  return '';
};

const Dropdown = ({ title, items, className = '', size = 'regular' }: DropdownProps) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const trigger = (
    <button
      type="button"
      className={joinActive(chipFor(size), isOpen)}
      aria-expanded={isOpen}
      aria-haspopup="menu"
    >
      <span className="max-w-48 truncate" title={title}>
        {title}
      </span>
      <HeaderIcon
        name="chevron-down"
        className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
      />
    </button>
  );

  return (
    <BaseDropdown
      trigger={trigger}
      isOpen={isOpen}
      onToggle={setIsOpen}
      className={className}
      align="left"
    >
      {items.map((item, index) => {
        const roundedClasses = roundedFor(index === 0, index === items.length - 1);
        const itemClass = `header-bar-panel-item block px-3 py-2 text-xs font-medium transition-colors ${roundedClasses}`;
        return (
          <li key={`${item.url}-${item.title}`} role="none">
            {item.isExternal ? (
              <a
                href={item.url}
                className={itemClass}
                target="_blank"
                rel="noreferrer"
                onClick={() => setIsOpen(false)}
                role="menuitem"
                tabIndex={isOpen ? 0 : -1}
              >
                {item.title}
              </a>
            ) : (
              <I18NLink
                to={item.url}
                className={itemClass}
                activeClassname="header-bar-panel-item-active"
                onClick={() => setIsOpen(false)}
                role="menuitem"
                tabIndex={isOpen ? 0 : -1}
              >
                {item.title}
              </I18NLink>
            )}
          </li>
        );
      })}
    </BaseDropdown>
  );
};

export type { MenuSize, DropdownItem, DropdownProps };
export { Dropdown };
