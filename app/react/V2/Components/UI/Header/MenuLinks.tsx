import React from 'react';
import { t, Translate } from '#app/I18N/index.js';
import { I18NLink } from '#app/I18N/I18NLinkV2.js';
import { Dropdown, type DropdownItem, type MenuSize } from './Dropdown.js';
import { HeaderIcon, headerChipClass } from './headerIcons.js';
import { MoreMenu } from './MoreMenu.js';
import type { MenuAlign } from './menuFit.js';
import { useMenuFit } from './useMenuFit.js';

type HeaderLink = {
  id?: string;
  _id?: string;
  localId?: string;
  title: string;
  url?: string;
  type: 'link' | 'group';
  sublinks?: HeaderLink[];
};

type MenuLinksProps = {
  links?: HeaderLink[];
  className?: string;
  endOverlapPx?: number;
  align?: MenuAlign;
  size?: MenuSize;
};

const labelClasses = 'max-w-[12rem] truncate';
const activeClasses = 'header-bar-button-active';

const chipFor = (size: MenuSize) =>
  size === 'small'
    ? 'header-bar-button relative flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors shrink-0'
    : `relative ${headerChipClass} shrink-0`;

const linkKey = (link: HeaderLink) => String(link.id ?? link._id ?? link.localId ?? link.title);
const hasContent = (link: HeaderLink) => link.type !== 'group' || (link.sublinks?.length ?? 0) > 0;
const menuLabel = (title: string): string => t('Menu', title, null, false);

const toDropdownItem = (sublink: HeaderLink): DropdownItem => {
  const url = sublink.url || '/';
  return { title: menuLabel(sublink.title), url, isExternal: url.startsWith('http') };
};

const renderLink = (link: HeaderLink, size: MenuSize) => {
  const label = menuLabel(link.title);
  const navButtonClasses = chipFor(size);
  if (link.type === 'group') {
    return (
      <Dropdown
        key={linkKey(link)}
        title={label}
        items={(link.sublinks ?? []).map(toDropdownItem)}
        size={size}
      />
    );
  }
  const url = link.url || '/';
  if (url.startsWith('http')) {
    return (
      <a
        key={linkKey(link)}
        href={url}
        className={navButtonClasses}
        target="_blank"
        rel="noreferrer"
      >
        <span className={labelClasses} title={label}>
          {label}
        </span>
      </a>
    );
  }
  return (
    <I18NLink
      key={linkKey(link)}
      to={url}
      className={navButtonClasses}
      activeClassname={activeClasses}
    >
      <span className={labelClasses} title={label}>
        {label}
      </span>
    </I18NLink>
  );
};

const renderMeasure = (link: HeaderLink, size: MenuSize) => (
  <span key={linkKey(link)} className={chipFor(size)}>
    <span className={labelClasses}>{menuLabel(link.title)}</span>
    {link.type === 'group' && <HeaderIcon name="chevron-down" className="shrink-0" />}
  </span>
);

const justifyClass = (align: MenuAlign) => {
  if (align === 'center') return 'justify-center';
  if (align === 'end') return 'justify-end';
  return 'justify-start';
};

const MenuLinks = ({
  links = [],
  className = '',
  endOverlapPx = 0,
  align = 'start',
  size = 'regular',
}: MenuLinksProps) => {
  const valid = links.filter(hasContent);
  const measureKey = `${size}\0${valid.map(link => `${linkKey(link)}:${menuLabel(link.title)}`).join('\0')}`;
  const { containerRef, measureRef, moreRef, visibleCount, hasMeasured, pad } = useMenuFit({
    itemCount: valid.length,
    measureKey,
    endOverlapPx,
    align,
  });

  if (!valid.length) return null;

  const visible = hasMeasured ? valid.slice(0, visibleCount) : valid;
  const overflow = hasMeasured ? valid.slice(visibleCount) : [];

  return (
    <nav
      ref={containerRef}
      className={['relative z-0 flex min-w-0 flex-1 items-center', className]
        .filter(Boolean)
        .join(' ')}
      style={{ paddingLeft: pad.left, paddingRight: pad.right }}
      aria-label={t('System', 'Primary', null, false)}
      aria-busy={!hasMeasured}
      data-menu-align={align}
      data-menu-size={size}
    >
      <div
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-[-9999px] top-0 flex items-center gap-2"
      >
        {valid.map(link => renderMeasure(link, size))}
        <span ref={moreRef} className={chipFor(size)}>
          <Translate>More</Translate>
          <span className="tabular-nums">99</span>
          <HeaderIcon name="chevron-down" className="shrink-0" />
        </span>
      </div>
      <div
        className={`flex min-w-0 flex-1 items-center gap-2 ${justifyClass(align)}${
          hasMeasured ? '' : ' overflow-x-auto'
        }`}
      >
        {visible.map(link => renderLink(link, size))}
        {overflow.length > 0 && <MoreMenu links={overflow} size={size} />}
      </div>
    </nav>
  );
};

export { MenuLinks };
export type { MenuLinksProps, HeaderLink, MenuAlign };
export type { MenuSize } from './Dropdown.js';
