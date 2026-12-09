import React from 'react';
import { BaseDropdown } from './BaseDropdown.js';
import { HeaderIcon, headerChipFor, joinActive } from './headerIcons.js';
import { panelRoundClass, renderHeaderMenuLink } from './menuLinkHelpers.js';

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

const Dropdown = ({ title, items, className = '', size = 'regular' }: DropdownProps) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const trigger = (
    <button
      type="button"
      className={joinActive(headerChipFor(size), isOpen)}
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
        const roundedClasses = panelRoundClass(index === 0, index === items.length - 1);
        return (
          <li key={`${item.url}-${item.title}`} role="none">
            {renderHeaderMenuLink({
              item,
              className: `header-bar-panel-item block px-3 py-2 text-xs font-medium transition-colors ${roundedClasses}`,
              isOpen,
              onNavigate: () => setIsOpen(false),
            })}
          </li>
        );
      })}
    </BaseDropdown>
  );
};

export type { MenuSize, DropdownItem, DropdownProps };
export { Dropdown };
