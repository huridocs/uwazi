import React, { useState } from 'react';
import { Translate } from '#app/I18N/index.js';
import { type MenuSize } from './Dropdown.js';
import { BaseDropdown } from './BaseDropdown.js';
import { HeaderIcon, headerChipFor, joinActive } from './headerIcons.js';
import {
  linkKey,
  menuLabel,
  renderHeaderMenuLink,
  toDropdownItem,
  type HeaderLink,
} from './menuLinkHelpers.js';

const MoreMenu = ({ links, size = 'regular' }: { links: HeaderLink[]; size?: MenuSize }) => {
  const [isOpen, setIsOpen] = useState(false);
  const trigger = (
    <button
      type="button"
      className={joinActive(headerChipFor(size, true), isOpen)}
      aria-expanded={isOpen}
      aria-haspopup="menu"
    >
      <Translate>More</Translate>
      <span className="tabular-nums">{links.length}</span>
      <HeaderIcon
        name="chevron-down"
        className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
      />
    </button>
  );

  return (
    <BaseDropdown trigger={trigger} isOpen={isOpen} onToggle={setIsOpen} align="right">
      {links.map(link => {
        if (link.type === 'group') {
          return (
            <li key={linkKey(link)} role="none">
              <span className="header-bar-panel-group block px-3 pt-2 pb-1 text-[0.6875rem] font-semibold uppercase tracking-wide">
                {menuLabel(link.title)}
              </span>
              <ul role="none">
                {(link.sublinks ?? []).map(toDropdownItem).map(item => (
                  <li key={`${item.url}-${item.title}`} role="none">
                    {renderHeaderMenuLink({
                      item,
                      className:
                        'header-bar-panel-item block ps-6 pe-3 py-2 text-xs font-medium transition-colors',
                      isOpen,
                      onNavigate: () => setIsOpen(false),
                    })}
                  </li>
                ))}
              </ul>
            </li>
          );
        }
        return (
          <li key={linkKey(link)} role="none">
            {renderHeaderMenuLink({
              item: toDropdownItem(link),
              className:
                'header-bar-panel-item block px-3 py-2 text-xs font-medium transition-colors',
              isOpen,
              onNavigate: () => setIsOpen(false),
            })}
          </li>
        );
      })}
    </BaseDropdown>
  );
};

export { MoreMenu };
