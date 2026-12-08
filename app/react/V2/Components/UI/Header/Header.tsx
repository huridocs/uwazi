import React, { useEffect, useLayoutEffect } from 'react';
import { bindActionCreators } from 'redux';
import { connect, ConnectedProps } from 'react-redux';
import { actions } from '#app/BasicReducer/index.js';
import { Translate } from '#app/I18N/index.js';
import { IStore } from '#app/istore.js';
import { wrapDispatch } from '#app/Multireducer/index.js';
import { SiteName } from '#app/App/SiteName.js';
import { AppDispatch } from '#app/thunkDispatch.js';
import { LanguageDropdown } from './LanguageDropdown.js';
import { MenuLinks } from './MenuLinks.js';
import { MobileMenuDropdown } from './MobileMenuDropdown.js';
import { MobileOptionsMenu } from './MobileOptionsMenu.js';
import { LiveTranslateBanner } from './LiveTranslateBanner.js';
import { HeaderUtilities } from './HeaderUtilities.js';
import { menuAlignOf, useHeaderModel } from './useHeaderModel.js';
import { headerHeightRem, type HeaderHeight, type HeaderLayout } from '#V2/theme/headerLayout.js';

const mapStateToProps = (state: IStore) => ({
  librarySearch: state.library.search,
  libraryFilters: state.library.filters,
});

const mapDispatchToProps = (dispatch: AppDispatch) =>
  bindActionCreators(
    { setSidePanelView: actions.set.bind(null, 'library.sidepanel.view') },
    wrapDispatch(dispatch, 'library')
  );

const connector = connect(mapStateToProps, mapDispatchToProps);
type HeaderReduxProps = ConnectedProps<typeof connector>;

const useIsomorphicLayoutEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect;

const useHeaderChromeAttrs = (layout: HeaderLayout, height: HeaderHeight) => {
  useIsomorphicLayoutEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    if (layout !== 'standard') root.dataset.headerLayout = layout;
    else root.removeAttribute('data-header-layout');
    if (height !== 'default') root.dataset.headerHeight = height;
    else root.removeAttribute('data-header-height');
    return () => {
      root.removeAttribute('data-header-layout');
      root.removeAttribute('data-header-height');
    };
  }, [layout, height]);
};

const HeaderView = ({ librarySearch, libraryFilters, setSidePanelView }: HeaderReduxProps) => {
  const openLibrary = () => setSidePanelView('library');
  const model = useHeaderModel({ librarySearch, libraryFilters, openLibrary });
  useHeaderChromeAttrs(model.layout, model.barHeight);

  const utilities = (
    <HeaderUtilities
      isMobile={model.isMobile}
      shouldShowLibrary={model.shouldShowLibrary}
      authenticatedUser={model.authenticatedUser}
      libraryUrl={model.libraryUrl}
      barAction={model.barAction}
      optionsMenu={
        <MobileOptionsMenu actions={model.menuActions}>
          <LanguageDropdown />
        </MobileOptionsMenu>
      }
      openLibrary={openLibrary}
    />
  );

  const logo = (
    <div
      className={`shrink-0 overflow-hidden ${model.compact ? 'max-w-[7rem]' : 'max-w-[12.5rem]'}`}
      data-part="logo"
    >
      <SiteName
        className="header-bar-brand min-w-0 px-0 py-0 text-base font-semibold"
        textClassName="truncate"
        hideTextWhenLogo
      />
    </div>
  );

  const menu = !model.isMobile ? (
    <MenuLinks
      links={model.links}
      endOverlapPx={16}
      align={menuAlignOf(model.layout)}
      size={model.compact ? 'small' : 'regular'}
    />
  ) : null;

  const heightRem = headerHeightRem(model.layout, model.barHeight);

  return (
    <header
      className="header-bar flex min-h-[var(--header-height,3.25rem)] flex-col"
      data-uwazi-header
      data-layout={model.layout}
    >
      <style>{`:root{--header-height:${heightRem}rem}`}</style>
      <a
        href="#main"
        className="header-bar-skip sr-only focus:not-sr-only absolute top-2 left-2 z-50 rounded-md p-2 ring-2"
      >
        <Translate>Skip to main content</Translate>
      </a>
      <div
        ref={model.barRef}
        className={`relative flex h-full min-h-[var(--header-height,3.25rem)] flex-1 items-center overflow-visible px-3 ${
          model.layout === 'menu-end' ? 'gap-3' : 'justify-between gap-4'
        }`}
      >
        {model.layout === 'menu-end' && !model.isMobile ? (
          <>
            <div data-testid="header-leading" className="flex shrink-0 items-center gap-3">
              {logo}
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
              {menu}
              {utilities}
            </div>
          </>
        ) : (
          <>
            <div data-testid="header-leading" className="flex min-w-0 flex-1 items-center gap-3">
              {model.isMobile ? <MobileMenuDropdown links={model.links} /> : null}
              {logo}
              {menu}
            </div>
            {utilities}
          </>
        )}
      </div>
      <LiveTranslateBanner />
    </header>
  );
};

const Header = connector(HeaderView);

export { Header };
