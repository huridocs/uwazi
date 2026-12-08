import React, { useMemo } from 'react';
import { t, Translate } from '#app/I18N/index.js';
import { I18NLink } from '#app/I18N/I18NLinkV2.js';
import { Dropdown, type MenuSize } from './Dropdown.js';
import { HeaderIcon, headerChipFor } from './headerIcons.js';
import { MoreMenu } from './MoreMenu.js';
import type { MenuAlign } from './menuFit.js';
import { useMenuFit } from './useMenuFit.js';
import { linkKey, menuLabel, toDropdownItem, type HeaderLink } from './menuLinkHelpers.js';

type MenuLinksProps = {
  links?: HeaderLink[];
  className?: string;
  endOverlapPx?: number;
  align?: MenuAlign;
  size?: MenuSize;
};

const labelClasses = 'max-w-[12rem] truncate';
const activeClasses = 'header-bar-button-active';

const hasContent = (link: HeaderLink) => link.type !== 'group' || (link.sublinks?.length ?? 0) > 0;

const renderLink = (link: HeaderLink, size: MenuSize) => {
  const label = menuLabel(link.title);
  const navButtonClasses = headerChipFor(size, true);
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
  <span key={linkKey(link)} className={headerChipFor(size, true)}>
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
  const valid = useMemo(() => links.filter(hasContent), [links]);
  const measureKey = useMemo(
    () => `${size}\0${valid.map(link => `${linkKey(link)}:${menuLabel(link.title)}`).join('\0')}`,
    [size, valid]
  );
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
        <span ref={moreRef} className={headerChipFor(size, true)}>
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
export type { MenuLinksProps, HeaderLink };
export type { MenuSize } from './Dropdown.js';

