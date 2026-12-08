import { useMemo } from 'react';
import { useAtomValue } from 'jotai';
import { useLocation } from 'react-router';
import type { IStore } from '#app/istore.js';
import { settingsAtom, userAtom } from '../../../atoms/index.js';
import { buildLibraryUrl } from './buildLibraryUrl.js';
import { useRememberedLibraryUrl } from '#V2/Routes/Library/useRememberedLibraryUrl.js';
import { useCompactBar } from './useCompactBar.js';
import type { MobileMenuAction } from './MobileMenuDropdown.js';
import type { MenuAlign } from './menuFit.js';
import type { HeaderLink } from './menuLinkHelpers.js';
import {
  drawnHeaderHeight,
  headerHeightOf,
  headerLayoutOf,
  type HeaderLayout,
} from '#V2/theme/headerLayout.js';

type LibrarySearch = IStore['library']['search'];
type LibraryFilters = IStore['library']['filters'];
const EMPTY_LINKS: HeaderLink[] = [];

const buildMobileActions = ({
  shouldShowLibrary,
  authenticatedUser,
  libraryUrl,
  openLibrary,
}: {
  shouldShowLibrary: boolean;
  authenticatedUser: boolean;
  libraryUrl: string;
  openLibrary: () => void;
}): MobileMenuAction[] => {
  const menuActions: MobileMenuAction[] = [];
  if (shouldShowLibrary) {
    menuActions.push({ id: 'library', label: 'Library', to: libraryUrl, onClick: openLibrary });
  }
  if (authenticatedUser) {
    menuActions.push({ id: 'settings', label: 'Settings', to: '/settings/account' });
  } else {
    menuActions.push({ id: 'sign-in', label: 'Sign in', to: '/login' });
  }
  return menuActions;
};

const splitMobileActions = (entries: MobileMenuAction[], authenticatedUser: boolean) => {
  const shortcutId = authenticatedUser ? 'library' : 'sign-in';
  return {
    barAction: entries.find(entry => entry.id === shortcutId),
    menuActions: entries.filter(entry => entry.id !== shortcutId),
  };
};

const menuAlignOf = (layout: HeaderLayout): MenuAlign => {
  if (layout === 'menu-centred') return 'center';
  if (layout === 'menu-end') return 'end';
  return 'start';
};

const useLibraryUrl = (librarySearch: LibrarySearch, libraryFilters: LibraryFilters) => {
  const settings = useAtomValue(settingsAtom);
  const location = useLocation();
  const libraryV2 = Boolean(settings.features?.featureFlagLibraryV2);
  const libraryBaseUrl = useMemo(
    () =>
      buildLibraryUrl({
        location,
        librarySearch,
        libraryFilters,
        defaultLibraryView: settings.defaultLibraryView,
        libraryV2,
      }),
    [location, librarySearch, libraryFilters, settings.defaultLibraryView, libraryV2]
  );
  return useRememberedLibraryUrl(libraryBaseUrl, libraryV2);
};

const useHeaderModel = ({
  librarySearch,
  libraryFilters,
  openLibrary,
}: {
  librarySearch: LibrarySearch;
  libraryFilters: LibraryFilters;
  openLibrary: () => void;
}) => {
  const authenticatedUser = Boolean(useAtomValue(userAtom)?._id);
  const settings = useAtomValue(settingsAtom);
  const { barRef, isMobile } = useCompactBar();
  const layout: HeaderLayout = isMobile ? 'standard' : headerLayoutOf(settings.themeVars);
  const barHeight = isMobile
    ? 'default'
    : drawnHeaderHeight(layout, headerHeightOf(settings.themeVars));
  const libraryUrl = useLibraryUrl(librarySearch, libraryFilters);
  const shouldShowLibrary = !settings.private || authenticatedUser;
  const mobile = splitMobileActions(
    buildMobileActions({ shouldShowLibrary, authenticatedUser, libraryUrl, openLibrary }),
    authenticatedUser
  );
  return {
    barRef,
    isMobile,
    layout,
    barHeight,
    compact: layout === 'compact',
    links: settings.links ?? EMPTY_LINKS,
    libraryUrl,
    shouldShowLibrary,
    authenticatedUser,
    ...mobile,
  };
};

export { useHeaderModel, menuAlignOf };
